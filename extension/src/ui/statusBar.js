// @ts-check
const vscode = require('vscode')
const { L } = require('../i18n')
const { cfg } = require('../settings')
const { SESS } = require('../constants')
const { windows } = require('../data/limits')
const { currentLimits, windowName } = require('../codex/quota')
const { readTotals } = require('../data/totals')
const { forecast } = require('../data/forecast')
const { pct, tok, groupNum, bar, fmtMs, timeLeft } = require('../util/format')
const { workspaceWhere } = require('../util/projects')
const { recentSessions } = require('../data/recent')
const { projectLabels } = require('../data/projectLabels')
const { repoUrl, extensionVersion } = require('../util/versions')
const { clickCommand } = require('./menu')
const { displayedPercent, quotaModeLabel, quotaTone } = require('./quotaDisplay')

const WATCHED_KINDS = ['five_hour', 'seven_day']

function worstPercent(usage) {
  const percents = windows(usage).filter(w => WATCHED_KINDS.includes(w.kind)).map(w => w.p)
  return Math.max(...percents, 0)
}

function statusText(usage, totals) {
  const parts = []
  if (cfg('showFiveHour', true)) {
    const reset = cfg('showResetTimer', false) ? timeLeft(usage.fiveHourResetsAt) : ''
    parts.push(`${L.h5} ${pct(displayedPercent(usage.fiveHour))}${reset ? ` ⏱${reset}` : ''}`)
  }
  if (cfg('showWeek', true)) {
    const reset = cfg('showWeekResetTimer', false) ? timeLeft(usage.sevenDayResetsAt) : ''
    parts.push(`${L.week} ${pct(displayedPercent(usage.sevenDay))}${reset ? ` ⏱${reset}` : ''}`)
  }
  if (parts.length) parts.unshift(quotaModeLabel())
  if (cfg('showToday', true)) parts.push(`${L.today} ${tok(totals.periods.today.total)}`)

  const tone = quotaTone(worstPercent(usage))
  const icon = tone === 'crit' ? '$(error)' : tone === 'warn' ? '$(warning)' : '$(pulse)'
  return `${icon} Codex${parts.length ? ` · ${parts.join(' · ')}` : ''}`
}

function statusBackground(usage) {
  const tone = quotaTone(worstPercent(usage))
  if (tone === 'crit') return new vscode.ThemeColor('statusBarItem.errorBackground')
  if (tone === 'warn') return new vscode.ThemeColor('statusBarItem.warningBackground')
  return undefined
}

function tooltipText(usage, totals, eta) {
  const versionLink = `[_v${extensionVersion()}_](${repoUrl()})`
  // The panel shows absolute reset times; the tooltip keeps the countdown.
  const rows = windows(usage).map(window => {
    const left = timeLeft(window.resetsAt)
    const percent = displayedPercent(window.p)
    return `| **${windowName(window)}** | ${bar(percent, quotaTone(window.p))} | **${pct(percent)}** | ${left ? L.resets : ''} | ${left} |`
  })

  // "resets in" and the time are two columns: the words line up on the left, the times on the right,
  // and the last, right-aligned column puts the version in the header's top right corner
  const blocks = [[`| **${L.title}** | | ${rows.length ? quotaModeLabel() : ''} | | ${versionLink} |`, '|:--|:--|--:|:--|--:|', ...rows].join('\n')]
  if (eta) blocks.push(`$(flame) ${L.forecast} **${fmtMs(eta)}**`)
  blocks.push('---')
  blocks.push(`${L.todayLine}: **${groupNum(totals.periods.today.total)}** ${L.tokens} · ${L.sessions}: ${totals.sessionsToday}`)
  if (!usage.limits.length) blocks.push(L.codexUnavailable)
  else if (usage.source === 'local') blocks.push(L.codexLocalLimits)
  return blocks.join('\n\n')
}

function trackHistory(app, usage) {
  if (!usage.updatedAt || usage.fiveHour == null) {
    app.history = []
    app.lastStamp = 0
    app.lastQuota = null
    return
  }
  const quota = `${usage.source}:${usage.fiveHourResetsAt || ''}`
  if (app.lastQuota === quota && app.lastStamp === usage.updatedAt) return
  if (app.lastQuota !== quota) app.history = []
  app.lastQuota = quota
  app.lastStamp = usage.updatedAt
  const previous = app.history[app.history.length - 1]
  if (previous && usage.fiveHour < previous.p) app.history = []
  app.history.push({ t: usage.updatedAt, p: usage.fiveHour })
  app.history = app.history.slice(-60)
}

function createStatusBar(app, { alerts, onUpdate }) {
  const item = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 100)
  item.command = 'codexUsage.menu'

  function showEmpty() {
    app.last = null
    item.text = `$(pulse) ${L.noData}`
    item.tooltip = new vscode.MarkdownString(`${app.accountPending ? L.codexLoading : L.codexUnavailable}\n\n${L.lookingIn} \`${SESS.replace(/`/g, '')}\``, false)
    item.command = clickCommand()
    item.backgroundColor = undefined
    item.show()
    onUpdate()
  }

  function render() {
    const sessions = app.sessions
    const usage = currentLimits(app.account, app.localQuota)
    // the per-bar split and the project's own totals are for the panel only
    const panelOpen = !!(app.panelOpen && app.panelOpen())
    const totals = readTotals(sessions, app.machineId, null, { detailed: panelOpen })
    const where = workspaceWhere()
    const projectTotals = where && panelOpen ? readTotals(sessions, app.machineId, where) : null
    const recent = panelOpen
      ? { all: recentSessions(sessions, app.machineId), project: where ? recentSessions(sessions, app.machineId, where) : null }
      : null
    if (!usage.limits.length && !sessions.length) return showEmpty()

    item.command = clickCommand()
    trackHistory(app, usage)
    if (usage.source === 'account' || !cfg('accountLimits', true)) alerts(usage)
    const eta = forecast(app.history, usage)
    // the switch says `api (client-a)` when this computer has another `api` folder too
    const project = where ? projectLabels(sessions).labelOf(where.name, where.pid, where.parent, app.machineId) : null
    const updatedAt = sessions.reduce((last, session) => Math.max(last, session.d.updatedAt), usage.updatedAt)
    app.last = { usage, totals, projectTotals, project, recent, eta, updatedAt }

    item.text = statusText(usage, totals)
    item.backgroundColor = statusBackground(usage)
    item.tooltip = new vscode.MarkdownString(tooltipText(usage, totals, eta), true)
    item.show()
    onUpdate()
  }

  return { item, render }
}

module.exports = { createStatusBar }
