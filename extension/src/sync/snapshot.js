// @ts-check
const { createHash, randomUUID } = require('crypto')
const fs = require('fs/promises')
const path = require('path')
const { HOUR, DAY, KEEP_DAYS } = require('../constants')

const digest = value => createHash('sha256').update(value).digest('hex')
const validId = id => /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id)
const limit = 4 * 1024 * 1024
const label = s => typeof s === 'string' && s.length <= 128 && !/[\x00-\x1f\\/]/.test(s) && !(s in Object.prototype)
const number = n => Number.isSafeInteger(n) && n >= 0
function check(ok) {
  if (!ok) throw Error('Invalid sync snapshot')
}

function encode(id, name, local, names) {
  check(label(name) && name)
  const sessions = local.map(({ name, d }) => ({
    key: digest(name), pid: d.pid ? digest(d.pid) : '',
    project: names && label(d.project) ? d.project : '',
    updated: d.updatedAt,
    hours: Object.entries(d.buckets).map(([h, total]) => {
      const { m, k } = d.detail[h]
      return [Number(h), total, Object.fromEntries(Object.entries(m).filter(([key]) => label(key))), k.i, k.o, k.w, k.r]
    }),
  })).sort((a, b) => a.key.localeCompare(b.key))
  const raw = JSON.stringify({ version: 1, id, name, sessions })
  check(Buffer.byteLength(raw) <= limit)
  return raw
}

function decode(raw, id, now = Date.now()) {
  check(validId(id) && Buffer.byteLength(raw) <= limit)
  const data = JSON.parse(raw)
  check(data.version === 1 && data.id === id && label(data.name) && data.name && Array.isArray(data.sessions))
  const sessions = []
  for (const { key, pid, project, updated, hours } of data.sessions) {
    check(typeof key === 'string' && typeof pid === 'string' && /^[a-f0-9]{64}$/.test(key) && (!pid || /^[a-f0-9]{64}$/.test(pid)) && label(project))
    check(number(updated) && updated <= now + HOUR && Array.isArray(hours))
    const buckets = {}, detail = {}
    for (const [h, total, m, i, o, w, r] of hours) {
      check([h,total,i,o,w,r].every(number) && h % HOUR === 0 && h <= updated)
      check(m && typeof m === 'object' && !Array.isArray(m) && Object.entries(m).every(([k,v]) => label(k) && number(v)))
      if (h + HOUR <= now - KEEP_DAYS * DAY) continue
      buckets[h] = total
      detail[h] = { m, k: { i,o,w,r }, p: project ? { [project]: total } : {} }
    }
    if (Object.keys(buckets).length) sessions.push({ name: key, machine: id,
      d: { updatedAt: updated, project, pid, buckets, detail } })
  }
  return { id, name: data.name, sessions }
}

function merge(local, peers, selected, excluded) {
  const rows = new Map()
  if (!selected || selected === 'local') for (const s of local) rows.set(digest(s.name), s)
  for (const peer of peers) {
    if (excluded.includes(peer.id) || (selected && selected !== peer.id)) continue
    for (const s of peer.sessions) {
      const old = rows.get(s.name)
      if (!old || old.d.updatedAt < s.d.updatedAt) rows.set(s.name, s)
    }
  }
  return [...rows.values()]
}

async function folder(directory, id, raw, signal) {
  if (!path.isAbsolute(directory)) throw Error('sync.directory')
  const root = path.join(directory, 'CodexUsageSync')
  await fs.access(directory)
  await fs.mkdir(root, { recursive: true })
  if ((await fs.lstat(root)).isSymbolicLink()) throw Error('sync.directory')
  const target = path.join(root, id + '.json')
  const entries = await fs.readdir(root, { withFileTypes: true })
  const peers = []
  let unchanged = false, invalid = 0
  for (const entry of entries) {
    const key = entry.name.slice(0,-5)
    if (!entry.isFile() || !entry.name.endsWith('.json') || !validId(key)) continue
    const file = path.join(root, entry.name)
    try {
      check((await fs.stat(file)).size <= limit)
      const content = await fs.readFile(file, 'utf8')
      if (key === id) unchanged = content === raw
      else peers.push(decode(content, key))
    } catch { invalid++ }
  }
  if (!unchanged && !signal.aborted) {
    const tmp = target + '.' + randomUUID()
    try {
      await fs.writeFile(tmp, raw, { flag: 'wx', mode: 0o600 })
      if (!signal.aborted) await fs.rename(tmp, target)
    } finally { await fs.rm(tmp, { force: true }) }
  }
  return { peers, invalid }
}

module.exports = { encode, decode, merge, folder, validId, digest, limit }
