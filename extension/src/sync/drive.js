// @ts-check
const { spawn } = require('child_process')
const path = require('path')
const { gzipSync, gunzipSync } = require('zlib')
const { decode, digest, validId, limit } = require('./snapshot')

async function drive(executable, url, id, raw, signal) {
  const match = /^(?:https:\/\/docs\.google\.com\/spreadsheets\/d\/)?([\w-]{15,})(?:\/.*)?$/.exec(url)
  if (!match || !executable) throw Error('Codex / sync.spreadsheet')
  return withDrive(executable, signal, call => sheets((tool, args) =>
    call(tool, { spreadsheet_id: match[1], ...args }), id, raw))
}

async function discover(call) {
  const title = 'Codex Usage Monitor'
  const mime_type = 'application/vnd.google-apps.spreadsheet'
  const { results, next_page_token } = await call('search', {
    special_filter_query_str: "name = 'Codex Usage Monitor' and mimeType = 'application/vnd.google-apps.spreadsheet' and 'me' in owners and trashed = false",
    item_type: 'document', topn: 2, best_effort_fetch: false,
  })
  if (!Array.isArray(results) || results.length > 1 || next_page_token) throw Error('ambiguous')
  let id
  if (results.length) {
    const file = results[0]
    if (file.title !== title || file.mime_type !== mime_type || file.shared !== false) throw Error('unsafe')
    id = file.id
  } else {
    const created = await call('create_file', { title, mime_type })
    id = created.fileId
  }
  if (typeof id !== 'string' || !/^[\w-]{15,}$/.test(id)) throw Error('Codex MCP')
  const metadata = await call('get_spreadsheet_metadata', { spreadsheet_id: id })
  if (metadata.spreadsheetId !== id) throw Error('Codex MCP')
  return id
}

async function withDrive(executable, signal, operation) {
  if (!executable) throw Error('Codex MCP')
  const child = spawn(executable, ['app-server'], {
    cwd: path.dirname(executable), windowsHide: true, stdio: ['pipe','pipe','ignore'],
  })
  let seq = 0, buffer = '', pending, closed = false
  function stop() {
    closed = true
    pending?.reject(Error('Codex MCP'))
    child.kill()
  }
  child.once('error', stop)
  child.once('close', stop)
  child.stdin.on('error', stop)
  signal.addEventListener('abort', stop)
  const timer = setTimeout(stop, 90000)
  const send = msg => child.stdin.write(JSON.stringify(msg) + '\n')
  child.stdout.setEncoding('utf8').on('data', chunk => {
    buffer += chunk
    if (buffer.length > 8 * limit) return stop()
    const lines = buffer.split('\n')
    buffer = lines.pop() || ''
    for (const line of lines) {
      let msg
      try { msg = JSON.parse(line) } catch { continue }
      if (msg.method) {
        if (msg.id != null) send({ id: msg.id, error: { code: -32601, message: 'Interactive request unsupported' } })
        continue
      }
      if (!pending || msg.id !== seq) continue
      if (msg.error || msg.result?.isError) pending.reject(Error(pending.method))
      else pending.resolve(msg.result)
      pending = undefined
    }
  })
  /** @returns {Promise<any>} */
  function request(method, params) {
    return new Promise((resolve, reject) => {
      if (closed || signal.aborted) return reject(Error('Codex MCP'))
      pending = { resolve, reject, method }
      send({ id: ++seq, method, params })
    })
  }
  try {
    await request('initialize', { clientInfo: { name: 'usage_monitor', version: require('../../package.json').version }, capabilities: { experimentalApi: true } })
    send({ method: 'initialized', params: {} })
    const { thread } = await request('thread/start', { ephemeral: true })
    return await operation(async (tool, args) => {
      const result = await request('mcpServer/tool/call', { threadId: thread.id, server: 'codex_apps',
        tool: 'google_drive.' + tool, arguments: args })
      return result.structuredContent ?? JSON.parse(result.content[0].text)
    })
  } finally {
    clearTimeout(timer)
    signal.removeEventListener('abort', stop)
    stop()
  }
}

async function sheets(call, id, raw) {
  const { sheets } = await call('get_spreadsheet_metadata', {})
  const title = 'Codex-' + id
  const props = sheets.map(s => s.properties || s)
  if (!props.every(p => typeof p.title === 'string' && Number.isInteger(p.sheetId))) throw Error('Codex MCP')
  const mine = props.find(p => p.title === title)
  const peers = []
  let invalid = 0, unchanged = false
  for (const p of props) {
    const key = p.title.slice(6)
    if (!p.title.startsWith('Codex-') || !validId(key)) continue
    const { values } = await call('get_spreadsheet_range', {
      sheet_name: p.title, range: key === id ? 'A1' : 'A1:A160', value_render_option: 'UNFORMATTED_VALUE',
    })
    if (key === id) { unchanged = values?.[0]?.[0] === digest(raw); continue }
    try {
      const bytes = Buffer.from(values.slice(1).map(row => row[0]).join(''), 'base64')
      const text = gunzipSync(bytes, { maxOutputLength: limit }).toString()
      if (digest(text) !== values[0]?.[0]) throw Error('Checksum')
      peers.push(decode(text, key))
    } catch { invalid++ }
  }
  if (!unchanged) {
    const requests = []
    const sheetId = mine?.sheetId ?? require('crypto').randomInt(1, 2147483647)
    if (!mine) requests.push({ addSheet: { properties: { title, sheetId, gridProperties: { rowCount: 160, columnCount: 1 } } } })
    const chunks = gzipSync(raw).toString('base64').match(/.{1,40000}/g) || []
    requests.push({ updateCells: {
      range: { sheetId, startRowIndex: 0, endRowIndex: 160, startColumnIndex: 0, endColumnIndex: 1 },
      rows: [digest(raw), ...chunks].map(stringValue => ({ values: [{ userEnteredValue: { stringValue } }] })),
      fields: 'userEnteredValue',
    } })
    await call('batch_update_spreadsheet', { requests })
  }
  return { peers, invalid }
}

module.exports = { drive, sheets, withDrive, discover }
