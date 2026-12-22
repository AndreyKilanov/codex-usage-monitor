// @ts-check
const vscode = require('vscode')
const { L } = require('../i18n')
const { cfg } = require('../settings')
const { pct, groupNum } = require('../util/format')
const { displayedPercent, quotaModeLabel } = require('./quotaDisplay')
const { repoUrl } = require('../util/versions')

const EXTENSION_ID = 'andreykilanov.codex-usage-monitor'

function summaryText(last) {
  if (!last) return ''
  const { usage, totals } = last
  return `${quotaModeLabel()} · ${L.h5} ${pct(displayedPercent(usage.fiveHour))} · ${L.week} ${pct(displayedPercent(usage.sevenDay))} · ${L.today} ${groupNum(totals.periods.today.total)} ${L.tokens}`
}

const clickCommand = () => (cfg('clickAction', 'menu') === 'panel' ? 'codexUsage.open' : 'codexUsage.menu')

function createMenu(app, actions) {
  return async function menu() {
    const summary = summaryText(app.last)
    const setup = !cfg('sync.enabled', false) && app.sync.devices()
    const items = [
      { label: `$(graph) ${L.menuPanel}`, id: 'open' },
      setup
        ? { label: '$(cloud) ' + (setup.busy ? L.sync.connecting : L.sync.connect), id: 'connect',
            detail: L.sync.privacy + ' ' + setup.name + (setup.names ? ' · ' + L.sync.names : '') }
        : { label: '$(sync) ' + L.sync.run, id: 'sync' },
      { label: `$(copy) ${L.menuCopy}`, detail: summary, id: 'copy' },
      { label: `$(export) ${L.exportCsv}`, id: 'csv' },
      { label: `$(refresh) ${L.menuRefresh}`, id: 'refresh' },
      { label: `$(folder-opened) ${L.menuDataFolder}`, id: 'folder' },
      { label: `$(settings-gear) ${L.menuSettings}`, id: 'settings' },
      { label: `$(link-external) ${L.setupTitle}`, id: 'setup' },
      { label: `$(question) ${L.menuHelp}`, id: 'help' },
    ]
    const pick = await vscode.window.showQuickPick(items, { placeHolder: summary || L.title })
    if (!pick) return

    switch (pick.id) {
      case 'open': return actions.open()
      case 'connect':
      case 'sync':
        actions.open()
        return app.sync.action({ action: pick.id })
      case 'copy':
        await vscode.env.clipboard.writeText(summary)
        return vscode.window.showInformationMessage(`${L.copied} ${summary}`)
      case 'csv': return actions.exportCsv()
      case 'refresh': return actions.render()
      case 'folder': return actions.openDataFolder()
      case 'settings':
        return vscode.commands.executeCommand('workbench.action.openSettings', `@ext:${(app.context.extension && app.context.extension.id) || EXTENSION_ID}`)
      case 'setup': return actions.setup()
      case 'help': return vscode.env.openExternal(vscode.Uri.parse(`${repoUrl()}#readme`))
    }
  }
}

module.exports = { createMenu, clickCommand, summaryText }
