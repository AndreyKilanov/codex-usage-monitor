// @ts-check
const vscode = require('vscode')
const { createSync } = require('./sync')
const { cfg } = require('./settings')
const { L, pickLocale } = require('./i18n')
const { createAlerts } = require('./features/alerts')
const { createCsvExport } = require('./features/csv/export')
const { createStatusBar } = require('./ui/statusBar')
const { createPanel } = require('./ui/panel')
const { createMenu } = require('./ui/menu')
const { findCodex } = require('./codex/executable')
const { readAccountLimits } = require('./codex/appServer')
const { createRolloutReader } = require('./codex/rollouts')
const { accountSnapshot } = require('./codex/quota')
const { DIR, SESS } = require('./constants')
const { extensionVersion } = require('./util/versions')

const ACCOUNT_INTERVAL = 120_000
const ACCOUNT_URL = 'https://chatgpt.com/codex/settings/usage'

function activate(context) {
  pickLocale()
  /** @type {{ name: string, d: any, machine: string }[]} */
  const sessions = []
  const app = { context, machineId: 'local', last: null, history: [], lastStamp: 0, lastQuota: null,
    sessions, localQuota: /** @type {import('./codex/quota').Snapshot | null} */ (null),
    account: /** @type {import('./codex/quota').Snapshot | null} */ (null), accountPending: false }
  app.sync = createSync(app)
  const panel = createPanel(app)
  const statusBar = createStatusBar(app, { alerts: createAlerts(context), onUpdate: panel.push })
  app.render = statusBar.render
  app.panelOpen = panel.isOpen
  const readRollouts = createRolloutReader(DIR, app.machineId)
  const localAbort = new AbortController()
  let localPending
  let accountAbort
  let refreshTimer
  let accountTimer
  let disposed = false

  function refreshLocal() {
    if (disposed || localPending) return localPending
    localPending = readRollouts(localAbort.signal).then(result => {
      if (disposed) return
      app.localQuota = result.quota
      app.sync.update(result.sessions)
    }).catch(() => {}).finally(() => { localPending = undefined })
    return localPending
  }

  async function refreshAccount() {
    if (disposed || accountAbort || !cfg('accountLimits', true)) return
    const request = new AbortController()
    accountAbort = request
    try {
      const executable = findCodex()
      const reply = executable ? await readAccountLimits(executable, extensionVersion(), request.signal) : null
      if (!request.signal.aborted) {
        const snapshot = accountSnapshot(reply)
        app.account = snapshot.limits.length ? snapshot : null
      }
    } catch {
      if (!request.signal.aborted) app.account = null
    } finally {
      if (accountAbort === request) {
        accountAbort = undefined
        app.accountPending = false
        app.render()
      }
    }
  }

  async function refresh() {
    await Promise.all([refreshLocal(), refreshAccount()])
  }

  function schedule() {
    clearInterval(refreshTimer)
    clearInterval(accountTimer)
    refreshTimer = setInterval(() => { void refreshLocal() }, Math.max(10, cfg('refreshIntervalSeconds', 30)) * 1000)
    if (cfg('accountLimits', true)) {
      accountTimer = setInterval(() => { void refreshAccount() }, ACCOUNT_INTERVAL)
    } else {
      accountAbort?.abort()
      accountAbort = undefined
      app.account = null
      app.accountPending = false
    }
  }

  const accountPage = () => vscode.env.openExternal(vscode.Uri.parse(ACCOUNT_URL))
  const openDataFolder = async () => {
    try { await vscode.commands.executeCommand('revealFileInOS', vscode.Uri.file(SESS)) }
    catch { await vscode.window.showInformationMessage(`${L.lookingIn} ${SESS}`) }
  }
  const exportCsv = createCsvExport(app)
  const menu = createMenu(app, { open: panel.open, exportCsv, render: refresh, openDataFolder, setup: accountPage })

  app.accountPending = cfg('accountLimits', true)
  app.render()
  schedule()
  void refresh()
  context.subscriptions.push(
    statusBar.item,
    vscode.workspace.onDidChangeConfiguration(event => {
      if (!event.affectsConfiguration('codexUsage')) return
      pickLocale()
      if (event.affectsConfiguration('codexUsage.sync')) app.sync.configure()
      schedule()
      app.render()
      void refresh()
    }),
    vscode.commands.registerCommand('codexUsage.open', panel.open),
    vscode.commands.registerCommand('codexUsage.refresh', refresh),
    vscode.commands.registerCommand('codexUsage.exportCsv', exportCsv),
    vscode.commands.registerCommand('codexUsage.account', accountPage),
    vscode.commands.registerCommand('codexUsage.menu', menu),
    vscode.commands.registerCommand('codexUsage.openDataFolder', openDataFolder),
    { dispose() {
      disposed = true
      app.sync.stop()
      localAbort.abort()
      const request = accountAbort
      accountAbort = undefined
      request?.abort()
      clearInterval(refreshTimer)
      clearInterval(accountTimer)
    } },
  )
}

module.exports = { activate }
