// @ts-check
const vscode = require('vscode')
const { randomUUID } = require('crypto')
const { hostname } = require('os')
const { cfg } = require('../settings')
const { L } = require('../i18n')
const { findCodex } = require('../codex/executable')
const { encode, merge, folder } = require('./snapshot')
const { drive, withDrive, discover } = require('./drive')

function createSync(app) {
  const store = app.context.globalState
  const id = store.get('sync.uuid') || randomUUID()
  if (!store.get('sync.uuid')) void store.update('sync.uuid', id)
  let excluded = store.get('sync.excluded', [])
  let connecting, disposed = false
  let local = [], peers = [], selected = '', timer, active, last = 0, error = '', ready = false
  const name = () => String(cfg('sync.deviceName', '') || hostname()).replace(/[\x00-\x1f\\/]/g, '-').trim().slice(0,64) || id
  const enabled = () => cfg('sync.enabled', false)
  function render() {
    app.sessions = enabled() ? merge(local, peers, selected, excluded) : local
    app.render()
  }
  function devices() {
    if (!enabled()) return { setup: true, text: L.sync, busy: !!connecting, error, name: name(), names: cfg('sync.includeProjectNames', false) }
    const list = [{ id: 'local', name: name(), sessions: local }, ...peers]
    const today = new Date().setHours(0,0,0,0)
    const totals = new Map()
    for (const { machine, d } of merge(local, peers, '', excluded)) {
      let sum = totals.get(machine) || 0
      for (const [hour, value] of Object.entries(d.buckets)) if (+hour >= today) sum += Number(value)
      totals.set(machine, sum)
    }
    return { selected, last, error, busy: !!active, text: L.sync,
      rows: list.map(device => ({
        id: device.id, name: device.name, excluded: excluded.includes(device.id),
        today: totals.get(device.id) || 0,
        updated: device.sessions.reduce((n, s) => Math.max(n, s.d.updatedAt), 0),
      })) }
  }
  async function run() {
    if (!enabled() || active || !ready) return
    const request = new AbortController()
    active = request
    error = ''
    render()
    try {
      const raw = encode(id, name(), local, cfg('sync.includeProjectNames', false))
      const result = cfg('sync.provider', 'folder') === 'drive'
        ? await drive(findCodex(), cfg('sync.spreadsheet', ''), id, raw, request.signal)
        : await folder(cfg('sync.directory', ''), id, raw, request.signal)
      if (request.signal.aborted) return
      peers = result.peers
      if (!result.invalid) last = Date.now()
      else error = L.sync.invalid + ' ' + result.invalid
      if (selected && selected !== 'local' && !peers.some(p => p.id === selected)) selected = ''
    } catch (e) {
      if (request.signal.aborted) return
      error = L.sync.failed + ' ' + (e.code || (['Codex MCP','Codex / sync.spreadsheet','sync.directory','mcpServer/tool/call'].includes(e.message) ? e.message : ''))
    } finally {
      if (active === request) {
        active = undefined
        render()
      }
    }
  }
  function stop() {
    clearInterval(timer)
    active?.abort()
    active = undefined
  }
  function configure() {
    stop()
    peers = []
    selected = error = ''
    last = 0
    render()
    if (!enabled()) return
    timer = setInterval(run, Math.min(86400, Math.max(30, Number(cfg('sync.interval', 60)) || 60)) * 1000)
    void run()
  }
  async function connect() {
    if (connecting || enabled() || disposed) return
    const request = new AbortController()
    connecting = request
    error = ''
    render()
    try {
      const sheet = await withDrive(findCodex(), request.signal, discover)
      const config = vscode.workspace.getConfiguration('codexUsage')
      for (const [key, value] of [['spreadsheet', sheet], ['provider', 'drive'], ['enabled', true]]) {
        if (disposed || enabled()) return
        await config.update('sync.' + key, value, vscode.ConfigurationTarget.Global)
      }
    } catch (e) {
      error = ['ambiguous', 'unsafe'].includes(e.message) ? L.sync.conflict : L.sync.setupFailed
    } finally {
      connecting = undefined
      if (!disposed) render()
    }
  }
  async function action({ action, key }) {
    if (action === 'connect') return connect()
    if (!enabled()) return
    if (action === 'sync') return run()
    if (action === 'rename') {
      const value = await vscode.window.showInputBox({ prompt: L.sync.rename, value: name() })
      if (value?.trim()) await vscode.workspace.getConfiguration('codexUsage').update('sync.deviceName', value.trim().slice(0,64), vscode.ConfigurationTarget.Global)
      return
    }
    if (!['','local'].includes(key) && !peers.some(p => p.id === key)) return
    if (action === 'exclude' && key && key !== 'local') {
      excluded = excluded.includes(key) ? excluded.filter(k => k !== key) : [...excluded, key]
      if (selected === key) selected = ''
      await store.update('sync.excluded', excluded)
    } else if (action === 'select' && !excluded.includes(key)) selected = key
    render()
  }
  function update(sessions) {
    local = sessions
    if (!ready) { ready = true; configure() }
    else render()
  }
  return { update, configure, stop() { disposed = true; connecting?.abort(); stop() }, action, devices }
}
module.exports = { createSync }
