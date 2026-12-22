// @ts-check
const { L } = require('../i18n')

const STANDARD = { 300: 'five_hour', 10080: 'seven_day' }
const MAX_SNAPSHOT_AGE = 30 * 60_000
/** @typedef {{ kind: string, bucket: string, displayName: string, slot: string, minutes: number | null, percentUsed: number, resetsAt: string | null }} QuotaWindow */
/** @typedef {{ limits: QuotaWindow[], updatedAt: number }} Snapshot */
/** @returns {{ fiveHour: number | null, fiveHourResetsAt: string | null, sevenDay: number | null, sevenDayResetsAt: string | null, limits: QuotaWindow[], updatedAt: number }} */
const empty = () => ({ fiveHour: null, fiveHourResetsAt: null, sevenDay: null, sevenDayResetsAt: null, limits: [], updatedAt: 0 })

function normalizeLimits(snapshots, stamp, local = false) {
  /** @type {Snapshot} */
  const usage = { limits: [], updatedAt: stamp }
  for (const snapshot of snapshots) {
    const id = snapshot?.id || 'codex'
    if (typeof id !== 'string' || !/^[\w-]{1,60}$/i.test(id)) continue
    for (const slot of ['primary', 'secondary']) {
      const window = snapshot?.[slot]
      if (!window) continue
      const percent = local ? window.used_percent : window.usedPercent
      if (!Number.isFinite(percent) || percent < 0) continue
      const rawMinutes = local ? window.window_minutes : window.windowDurationMins
      const minutes = Number.isSafeInteger(rawMinutes) && rawMinutes > 0 ? rawMinutes : null
      const rawReset = local ? window.resets_at : window.resetsAt
      const reset = new Date(Number.isSafeInteger(rawReset) ? rawReset * 1000 : NaN)
      const resetsAt = reset.getTime() > 0 ? reset.toISOString() : null
      const standard = id === 'codex' ? STANDARD[minutes] : null
      const kind = standard || `${id}:${slot}:${minutes ?? ''}`
      const label = snapshot.limitName ?? snapshot.limit_name
      const displayName = typeof label === 'string' ? label.replace(/[^\p{L}\p{N} ()_.-]/gu, '').trim().slice(0, 60) : ''
      const percentUsed = Math.min(100, percent)
      usage.limits.push({ kind, bucket: id, displayName, slot, minutes, percentUsed, resetsAt })
    }
  }
  return usage
}

function accountSnapshot(response, stamp = Date.now()) {
  const snapshots = new Map()
  if (response?.rateLimits) {
    const id = response.rateLimits.limitId || 'codex'
    snapshots.set(id, { ...response.rateLimits, id })
  }
  for (const [id, snapshot] of Object.entries(response?.rateLimitsByLimitId || {})) {
    if (snapshot && typeof snapshot === 'object') snapshots.set(id, { ...snapshot, id })
  }
  return normalizeLimits(snapshots.values(), stamp)
}

/** @param {Snapshot | null} account @param {Snapshot | null} local */
function currentLimits(account, local, now = Date.now()) {
  const reported = account && now - account.updatedAt < MAX_SNAPSHOT_AGE ? account : null
  const source = reported || local
  if (!source || now - source.updatedAt >= MAX_SNAPSHOT_AGE) return { ...empty(), source: null }
  const windows = source.limits.filter(window => !window.resetsAt || Date.parse(window.resetsAt) > now)
  const short = windows.find(window => window.kind === 'five_hour')
  const long = windows.find(window => window.kind === 'seven_day')
  return {
    fiveHour: short?.percentUsed ?? null, fiveHourResetsAt: short?.resetsAt ?? null,
    sevenDay: long?.percentUsed ?? null, sevenDayResetsAt: long?.resetsAt ?? null,
    limits: windows, updatedAt: source.updatedAt, source: reported ? 'account' : 'local',
  }
}

function windowName(window) {
  if (window.kind === 'five_hour') return L.win5
  if (window.kind === 'seven_day') return L.winWeek
  const label = window.bucket === 'codex' ? '' : `${window.displayName || window.bucket} · `
  const name = window.minutes == null ? (window.slot === 'primary' ? L.codexPrimary : L.codexSecondary)
    : window.minutes % 1440 === 0 ? `${window.minutes / 1440} ${L.d}`
    : window.minutes % 60 === 0 ? `${window.minutes / 60} ${L.h}` : `${window.minutes} ${L.min}`
  return label + name
}

module.exports = { accountSnapshot, currentLimits, normalizeLimits, windowName }
