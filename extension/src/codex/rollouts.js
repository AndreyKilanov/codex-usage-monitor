// @ts-check
const fs = require('fs')
const path = require('path')
const { DAY, HOUR, KEEP_DAYS } = require('../constants')
const { projectId } = require('../util/projects')
const { normalizeLimits } = require('./quota')

const MAX_LINE = 2 * 1024 * 1024
const ROLLOUT = /^rollout-.*\.jsonl$/
const count = value => Number.isSafeInteger(value) && value >= 0 ? value : 0
const cleanName = value => typeof value === 'string' && value.length <= 160 &&
  !Object.hasOwn(Object.prototype, value) && !/[\x00-\x1f\x7f]/.test(value) ? value : ''

function counters(usage) {
  const input = count(usage?.input_tokens)
  const read = Math.min(input, count(usage?.cached_input_tokens))
  const write = Math.min(input - read, count(usage?.cache_write_input_tokens))
  const output = count(usage?.output_tokens)
  return { total: Math.max(input + output, count(usage?.total_tokens)), i: input - read - write, o: output, w: write, r: read }
}

function difference(total, previous) {
  return {
    total: total.total - previous.total,
    i: Math.max(0, total.i - previous.i), o: Math.max(0, total.o - previous.o),
    w: Math.max(0, total.w - previous.w), r: Math.max(0, total.r - previous.r),
  }
}

function rolloutState(file) {
  return {
    identity: path.basename(file).replace(/^rollout-.*-([\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12})\.jsonl$/i, '$1'),
    project: '', pid: '', parent: '', model: '', previous: null, stamp: 0, offset: 0, skipping: false, carry: Buffer.alloc(0), inode: '',
    responses: new Set(), hours: new Map(), quota: null,
  }
}

function addUsage(state, stamp, usage, model, cutoff) {
  if (!usage.total || stamp < cutoff) return
  const hour = Math.floor(stamp / HOUR) * HOUR
  const bucket = state.hours.get(hour) || { total: 0, m: Object.create(null), k: { i: 0, o: 0, w: 0, r: 0 } }
  bucket.total += usage.total
  for (const key of ['i', 'o', 'w', 'r']) bucket.k[key] += usage[key]
  if (model) bucket.m[model] = (bucket.m[model] || 0) + usage.total
  state.hours.set(hour, bucket)
  state.stamp = Math.max(state.stamp, stamp)
}

function acceptLine(state, line, cutoff) {
  // Only decode records that can contain counters, context or a session header.
  if (!/"type"\s*:\s*"(?:session_meta|turn_context|token_usage_record|token_count)"/.test(line)) return
  let event
  try { event = JSON.parse(line) } catch { return }
  const data = event?.payload
  if (!data || typeof data !== 'object') return

  if (event.type === 'session_meta') {
    if (typeof data.id === 'string' && /^[\da-f-]{36}$/i.test(data.id)) state.identity = data.id.toLowerCase()
    if (typeof data.cwd === 'string' && data.cwd.length <= 4096) {
      const parts = data.cwd.split(/[\\/]/).filter(Boolean)
      state.project = cleanName(parts.at(-1))
      state.parent = cleanName(parts.at(-2))
      state.pid = projectId(data.cwd)
    }
    return
  }
  if (event.type === 'turn_context') {
    state.model = cleanName(data.model)
    return
  }

  const stamp = Date.parse(event.timestamp)
  if (!Number.isFinite(stamp) || stamp > Date.now() + 300_000) return
  if (event.type === 'token_usage_record') {
    if (typeof data.response_id === 'string' && data.response_id) {
      if (state.responses.has(data.response_id)) return
      state.responses.add(data.response_id)
    }
    const total = counters(data.thread_token_usage)
    if (total.total) state.previous = total
    addUsage(state, stamp, counters(data.usage), cleanName(data.model) || state.model, cutoff)
    return
  }
  if (event.type !== 'event_msg' || data.type !== 'token_count') return
  if (data.rate_limits && stamp >= (state.quota?.updatedAt || 0)) {
    const quota = normalizeLimits([{ ...data.rate_limits, id: data.rate_limits.limit_id }], stamp, true)
    if (quota.limits.length) state.quota = quota
  }
  if (!data.info?.total_token_usage) return
  const total = counters(data.info.total_token_usage)
  if (!total.total || state.previous?.total === total.total) return
  const usage = state.previous && total.total > state.previous.total
    ? difference(total, state.previous) : counters(data.info.last_token_usage)
  state.previous = total
  addUsage(state, stamp, usage, state.model, cutoff)
}

/** Reads only appended bytes, keeping a bounded unfinished record across refreshes. */
async function readFile(file, state, stat, cutoff, signal) {
  const stream = fs.createReadStream(file, { start: state.offset, end: stat.size - 1, signal })
  for await (const chunk of stream) {
    let start = 0
    while (start < chunk.length) {
      const newline = chunk.indexOf(10, start)
      const end = newline < 0 ? chunk.length : newline
      if (!state.skipping && state.carry.length + end - start > MAX_LINE) {
        state.skipping = true
        state.carry = Buffer.alloc(0)
      }
      if (!state.skipping) {
        const part = chunk.subarray(start, end)
        const line = state.carry.length ? Buffer.concat([state.carry, part]) : part
        if (newline < 0) state.carry = Buffer.from(line)
        else acceptLine(state, line.toString('utf8'), cutoff)
      }
      if (newline < 0) break
      state.carry = Buffer.alloc(0)
      state.skipping = false
      start = end + 1
    }
  }
  state.offset = stat.size
}

async function* findFiles(dir, depth, signal) {
  if (signal?.aborted) return
  let entries
  try { entries = await fs.promises.readdir(dir, { withFileTypes: true }) } catch { return }
  for (const entry of entries) {
    if (signal?.aborted) return
    const full = path.join(dir, entry.name)
    if (entry.isFile() && ROLLOUT.test(entry.name)) yield full
    else if (depth && entry.isDirectory() && /^\d{2,4}$/.test(entry.name)) yield* findFiles(full, depth - 1, signal)
  }
}

/** @param {string} home @param {string} machine */
function createRolloutReader(home, machine) {
  const cache = new Map()
  return async function scan(signal) {
    const cutoff = Date.now() - KEEP_DAYS * DAY
    const present = new Set()
    const sessions = new Map()
    let quota = null
    for (const dir of ['sessions', 'archived_sessions']) {
      for await (const file of findFiles(path.join(home, dir), dir === 'sessions' ? 3 : 0, signal)) {
        try {
          const stat = await fs.promises.lstat(file)
          if (!stat.isFile() || !stat.size || stat.mtimeMs < cutoff) continue
          const inode = `${stat.dev}:${stat.ino}:${stat.birthtimeMs}`
          let state = cache.get(file)
          if (!state || state.inode !== inode || stat.size < state.offset || (stat.size === state.size && stat.mtimeMs !== state.mtime)) {
            state = rolloutState(file)
            state.inode = inode
          }
          if (stat.size > state.offset) await readFile(file, state, stat, cutoff, signal)
          state.size = stat.size
          state.mtime = stat.mtimeMs
          cache.set(file, state)
          present.add(file)
          if (state.quota && (!quota || state.quota.updatedAt > quota.updatedAt)) quota = state.quota
          for (const hour of state.hours.keys()) if (hour < Math.floor(cutoff / HOUR) * HOUR) state.hours.delete(hour)
          const previous = sessions.get(state.identity)
          if (!state.hours.size || (previous && previous.d.updatedAt >= state.stamp)) continue
          const data = {
            project: state.project || null, pid: state.pid || null, parent: state.parent || null,
            updatedAt: state.stamp, buckets: Object.fromEntries([...state.hours].map(([hour, entry]) => [hour, entry.total])),
            detail: Object.fromEntries([...state.hours].map(([hour, entry]) => [hour, {
              m: entry.m, k: entry.k, p: state.project ? { [state.project]: entry.total } : {},
            }])),
          }
          sessions.set(state.identity, { name: state.identity, d: data, machine })
        } catch { cache.delete(file) }
      }
    }
    for (const file of cache.keys()) if (!present.has(file)) cache.delete(file)
    return { sessions: [...sessions.values()], quota }
  }
}

module.exports = { createRolloutReader }
