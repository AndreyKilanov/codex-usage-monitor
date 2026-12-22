const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const Module = require('node:module')
const vm = require('node:vm')

const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'codex-monitor-'))
process.env.CODEX_HOME = temp
test.after(() => fs.rmSync(temp, { recursive: true }))

const commands = new Map()
const items = []
const panels = []
const notifications = []
const settings = { accountLimits: false }
let changeSettings
const timestamp = new Date().toISOString()
const reset = Math.floor(Date.now() / 1000) + 3600
const stamp = Date.parse(timestamp)
const disposables = []
const vscode = {
  env: { language: 'en', openExternal() {} },
  workspace: {
    workspaceFolders: [],
    getConfiguration: () => ({ get: (name, fallback) => settings[name] ?? fallback }),
    onDidChangeConfiguration: handler => {
      changeSettings = () => handler({ affectsConfiguration: key => key === "codexUsage" || key === "codexUsage.sync" })
      return { dispose() {} }
    },
  },
  StatusBarAlignment: { Right: 1 },
  ViewColumn: { Beside: 2 },
  ThemeColor: class { constructor(id) { this.id = id } },
  MarkdownString: class { constructor(value) { this.value = value } },
  commands: {
    registerCommand(id, handler) {
      commands.set(id, handler)
      return { dispose() { commands.delete(id) } }
    },
  },
  window: {
    createStatusBarItem() {
      const item = { show() {}, dispose() {} }
      items.push(item)
      return item
    },
    createWebviewPanel() {
      const panel = {
        messages: [],
        webview: {
          postMessage: value => panel.messages.push(value),
          onDidReceiveMessage: handler => { panel.receive = handler },
        },
        onDidDispose() {},
        reveal() {},
      }
      panels.push(panel)
      return panel
    },
    showWarningMessage(message) { notifications.push(message) },
    showErrorMessage(message) { notifications.push(message) },
  },
}

const originalLoad = Module._load
Module._load = function (id, ...args) {
  return id === 'vscode' ? vscode : originalLoad.call(this, id, ...args)
}
let extension, createRolloutReader, accountSnapshot, currentLimits, projectId, buildCsv, displayedPercent, quotaTone
try {
  extension = require('../src/extension')
  ;({ createRolloutReader } = require('../src/codex/rollouts'))
  ;({ accountSnapshot, currentLimits } = require('../src/codex/quota'))
  ;({ projectId } = require('../src/util/projects'))
  ;({ buildCsv } = require('../src/features/csv/build'))
  ;({ displayedPercent, quotaTone } = require('../src/ui/quotaDisplay'))
} finally {
  Module._load = originalLoad
}

const count = (input, cache, output) => ({
  input_tokens: input, cached_input_tokens: cache, output_tokens: output, total_tokens: input + output,
})
const event = (type, payload) => JSON.stringify({ timestamp, type, payload }) + '\n'
const localLimit = { limit_id: 'codex', primary: { used_percent: 87, window_minutes: 300, resets_at: reset } }
const tokenEvent = (used, last, limits = null) => event('event_msg', {
  type: 'token_count', info: { total_token_usage: used, last_token_usage: last }, rate_limits: limits,
})
const newRecord = (usage, total, id) => event('token_usage_record', {
  response_id: id, model: 'gpt-test', usage, thread_token_usage: total,
})
const id = '11111111-2222-4333-a444-555555555555'
function fixture(home) {
  const dir = path.join(home, 'sessions', '2026', '12', '22')
  fs.mkdirSync(dir, { recursive: true })
  const file = path.join(dir, `rollout-2026-12-22T13-25-00-${id}.jsonl`)
  const baseline = [
    event('session_meta', { id, cwd: '/clients/Клиент/api', base_instructions: 'private fixture' }),
    event('turn_context', { model: 'legacy-model' }),
    tokenEvent(count(80, 20, 20), count(80, 20, 20)),
    newRecord(count(22, 10, 8), count(102, 30, 28), 'response-1'),
    tokenEvent(count(102, 30, 28), count(22, 10, 8), localLimit),
  ].join('')
  fs.writeFileSync(file, baseline)
  return { file, baseline }
}

test('local rollouts combine legacy and per-response counters without duplication', async () => {
  const home = path.join(temp, 'parser')
  const { file, baseline } = fixture(home)
  const scan = createRolloutReader(home, 'local')
  const first = await scan()
  const [session] = first.sessions
  assert.equal(session.name, id)
  assert.equal(session.d.project, 'api')
  assert.equal(session.d.pid, projectId('/clients/Клиент/api'))
  assert.equal(session.d.parent, 'Клиент')
  const [hour] = Object.values(session.d.detail)
  assert.deepEqual({ ...hour.m }, { 'legacy-model': 100, 'gpt-test': 30 })
  assert.deepEqual(hour.k, { i: 72, o: 28, r: 30, w: 0 })
  assert.ok(!JSON.stringify(session).includes('private fixture'))
  assert.equal(currentLimits(null, first.quota, stamp).fiveHour, 87)

  const append = Buffer.from(newRecord(count(14, 4, 6), count(116, 34, 34), 'response-2'))
  fs.appendFileSync(file, append.subarray(0, 40))
  assert.equal(Object.values((await scan()).sessions[0].d.buckets)[0], 130)
  fs.appendFileSync(file, append.subarray(40))
  fs.appendFileSync(file, append)
  assert.equal(Object.values((await scan()).sessions[0].d.buckets)[0], 150)
  const archive = path.join(home, 'archived_sessions')
  fs.mkdirSync(archive)
  fs.copyFileSync(file, path.join(archive, path.basename(file)))
  assert.equal((await scan()).sessions.length, 1)
  fs.writeFileSync(file, baseline)
  assert.equal(Object.values((await scan()).sessions[0].d.buckets)[0], 130)
})

test('account windows outrank local snapshots and expired windows are omitted', () => {
  const local = accountSnapshot({ rateLimits: { primary: { usedPercent: 9, windowDurationMins: 300, resetsAt: reset } } }, stamp)
  const account = accountSnapshot({
    rateLimits: { primary: { usedPercent: 30, windowDurationMins: 300, resetsAt: reset } },
    rateLimitsByLimitId: {
      codex: { primary: { usedPercent: 83, windowDurationMins: 300, resetsAt: reset },
        secondary: { usedPercent: 10, windowDurationMins: 10080, resetsAt: Math.floor(stamp / 1000) - 1 } },
      other: { primary: { usedPercent: 20, windowDurationMins: 90, resetsAt: reset } },
    },
  }, stamp)
  const result = currentLimits(account, local, stamp)
  assert.equal(result.fiveHour, 83)
  assert.equal(result.sevenDay, null)
  assert.equal(result.source, 'account')
  assert.equal(result.limits.length, 2)
})

test('quota warning colors follow the same boundaries in both display modes', () => {
  const cases = [
    [0, 100, 'ok'], [79, 21, 'ok'], [80, 20, 'warn'], [89, 11, 'warn'],
    [90, 10, 'crit'], [100, 0, 'crit'],
  ]
  try {
    for (const remaining of [true, false]) {
      settings.showRemainingLimits = remaining
      for (const [used, left, tone] of cases) {
        assert.equal(displayedPercent(used), remaining ? left : used)
        assert.equal(quotaTone(used), tone)
      }
      assert.equal(displayedPercent(null), null)
    }
    settings.warnAt = 75
    settings.critAt = 95
    assert.equal(quotaTone(75), 'warn')
    assert.equal(quotaTone(95), 'crit')
  } finally {
    delete settings.showRemainingLimits
    delete settings.warnAt
    delete settings.critAt
  }
})

test('extension activation updates the status, alerts and renders a working panel', async () => {
  fixture(temp)
  const stores = new Map()
  extension.activate({
    subscriptions: disposables,
    globalState: {
      get: (key, fallback) => stores.get(key) ?? fallback,
      update: (key, data) => stores.set(key, data),
    },
  })
  try {
    await commands.get('codexUsage.refresh')()
    assert.match(items[0].text, /Codex.*Remaining.*13%.*130/)
    assert.match(items[0].tooltip.value, /\*\*13%\*\*/)
    assert.equal(items[0].backgroundColor.id, "statusBarItem.warningBackground")
    assert.equal(notifications.length, 1)
    assert.match(notifications[0], /13% remaining/)
    commands.get('codexUsage.open')()
    panels[0].receive({ type: 'ready' })
    const message = panels[0].messages.at(-1)
    assert.equal(message.data.scopes.all.today.total, 130)
    assert.equal(message.data.windows.length, 1)
    assert.equal(message.data.windows[0].p, 13)
    assert.equal(message.data.windows[0].tone, "warn")
    assert.equal(message.data.quotaMode, "Remaining")
    assert.match(message.data.quotaNote, /local Codex/)

    const handlers = new Map()
    const elements = new Map()
    class Element {
      textContent = ''
      style = {}
      classList = { toggle() {}, add() {}, remove() {} }
      append(node) { (this.children ||= []).push(node) }
      appendChild() {}
      replaceChildren(...children) { this.children = children }
      setAttribute() {}
    }
    const document = {
      getElementById(id) {
        assert.ok(panels[0].webview.html.includes(`id="${id}"`), `Missing panel element ${id}`)
        if (!elements.has(id)) elements.set(id, new Element())
        return elements.get(id)
      },
      createElement: () => new Element(),
      createElementNS: () => new Element(),
    }
    const script = panels[0].webview.html.match(/<script nonce="[^"]+">([\s\S]*)<\/script>/)[1]
    vm.runInNewContext(script, {
      acquireVsCodeApi: () => ({ getState() {}, postMessage() {}, setState() {} }),
      document, window: { addEventListener: (name, fn) => handlers.set(name, fn) }, setInterval() {},
    })
    handlers.get('message')({ data: message })
    assert.equal(elements.get('ptotal').textContent, '130')
    assert.match(elements.get('rings').children[0].className, /\bwarn\b/)

    settings.showRemainingLimits = false
    changeSettings()
    await commands.get('codexUsage.refresh')()
    assert.match(items[0].text, /Codex.*Used.*87%.*130/)
    assert.match(items[0].tooltip.value, /\*\*87%\*\*/)
    assert.equal(items[0].backgroundColor.id, 'statusBarItem.warningBackground')
    const usedMessage = panels[0].messages.at(-1)
    assert.equal(usedMessage.data.quotaMode, 'Used')
    assert.equal(usedMessage.data.windows[0].p, 87)
    handlers.get('message')({ data: usedMessage })
    assert.match(elements.get('rings').children[0].className, /\bwarn\b/)
    assert.equal(notifications.length, 1)

    const { folder, encode } = require('../src/sync/snapshot')
    const remoteId = require('crypto').randomUUID()
    const { sessions } = await createRolloutReader(temp,'local')()
    sessions[0].name = 'other'
    await folder(temp, remoteId, encode(remoteId,'Mac',sessions,false),new AbortController().signal)
    settings['sync.enabled'] = true
    settings['sync.directory'] = temp
    changeSettings()
    for (let i=0; i<100 && panels[0].messages.at(-1).sync.busy; i++) await new Promise(resolve=>setTimeout(resolve,10))
    const both = panels[0].messages.at(-1)
    handlers.get('message')({ data: both })
    assert.equal(both.sync.rows.length,2)
    vscode.window.showQuickPick = async choices => {
      assert.equal(choices[1].id, 'sync')
      assert.equal(choices.some(item => item.id === 'connect'), false)
      return choices[1]
    }
    await commands.get('codexUsage.menu')()
    assert.equal(both.data.scopes.all.today.total,260)
    await panels[0].receive({type:'device',action:'select',key:remoteId})
    assert.equal(panels[0].messages.at(-1).data.scopes.all.today.total,130)
    await panels[0].receive({type:'device',action:'exclude',key:remoteId})
    assert.equal(panels[0].messages.at(-1).sync.selected,'')
    assert.equal(panels[0].messages.at(-1).data.scopes.all.today.total,130)
    settings['sync.enabled'] = false
    changeSettings()
    const setup = panels[0].messages.at(-1)
    assert.equal(setup.sync.setup,true)
    handlers.get('message')({ data: setup })
    assert.equal(elements.get('devices').children[0].children[0].textContent, 'Connect Google Drive')
    vscode.window.showQuickPick = async choices => {
      assert.match(choices[1].label, /Connect Google Drive/)
      assert.ok(choices[1].detail.includes(setup.sync.name))
      return choices[1]
    }
    await commands.get('codexUsage.menu')()
    assert.equal(panels[0].messages.at(-1).sync.error, setup.sync.text.setupFailed)
    assert.equal(settings['sync.enabled'], false)
  } finally {
    delete settings.showRemainingLimits
    for (const entry of disposables) entry.dispose()
  }
})

test('CSV protects formula-like project names', () => {
  const csv = buildCsv([{ t: stamp, v: 5, p: { ' =1+1': 5 } }], 'project')
  assert.match(csv, /' =1\+1/)
})
