const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { randomUUID } = require('node:crypto')
const { encode, decode, merge, folder } = require('../src/sync/snapshot')
const { sheets, discover } = require('../src/sync/drive')
const a = randomUUID(), b = randomUUID()
const now = Date.now(), h = Math.floor(now / 3600000) * 3600000
function row(name, n) {
  return { name, machine: 'local', d: { updatedAt: now, project: 'private-folder', parent: 'private-parent',
    pid: 'private-pid', buckets: { [h]: n }, detail: { [h]: {
      m: { codex: n }, k: { i: n, o: 0, w: 0, r: 0 }, p: { 'private-folder': n },
    } } } }
}
const local = [row('secret-session', 50)]
const one = encode(a, 'Windows', local, false)
const two = encode(b, 'Mac', [...local, row('unique', 80)], true)

test('private snapshot contains no session ids or project labels', () => {
  assert.doesNotMatch(one, /secret-session|private-/)
  assert.equal(decode(two,b).sessions[0].d.project,'private-folder')
  assert.throws(() => decode(one,b))
  assert.throws(() => decode(one.replace('\"codex\":50','\"codex\":-50'),a))
  assert.equal(decode(one,a,now+40*86400000).sessions.length,0)
})

test('duplicates, selection and local exclusion', () => {
  const peers = [decode(two,b)]
  assert.equal(merge(local, peers, '', []).length,2)
  assert.deepEqual(merge(local, peers, '', [b]),local)
  assert.deepEqual(merge(local, peers, 'local', []),local)
  assert.deepEqual(merge(local, peers, b, []),peers[0].sessions)
})

test('folder accepts simultaneous writers and skips corrupt snapshots', async t => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),'usage-sync-'))
  t.after(() => fs.rm(dir,{ recursive:true, force:true }))
  const signal = new AbortController().signal
  await Promise.all([folder(dir,a,one,signal),folder(dir,b,two,signal)])
  await fs.writeFile(path.join(dir,'CodexUsageSync',randomUUID()+'.json'),'{')
  const result = await folder(dir,a,one,signal)
  assert.equal(result.invalid,1)
  assert.deepEqual(result.peers,[decode(two,b)])
  await assert.rejects(folder(path.join(dir,'missing'),a,one,signal))
})

test('Drive keeps one tab per device and skips identical writes', async () => {
  const tabs = [], rows = new Map()
  let writes = 0
  async function call(tool,args) {
    if (tool === 'get_spreadsheet_metadata') return { sheets:tabs }
    if (tool === 'get_spreadsheet_range') return { values:rows.get(args.sheet_name) }
    assert.equal(tool,'batch_update_spreadsheet')
    writes++
    for (const { addSheet, updateCells } of args.requests) {
      if (addSheet) tabs.push(addSheet)
      else {
        const tab = tabs.find(s => s.properties.sheetId === updateCells.range.sheetId)
        rows.set(tab.properties.title,updateCells.rows.map(r=>[r.values[0].userEnteredValue.stringValue]))
      }
    }
  }
  await sheets(call,a,one)
  assert.deepEqual((await sheets(call,b,two)).peers,[decode(one,a)])
  assert.deepEqual((await sheets(call,a,one)).peers,[decode(two,b)])
  assert.equal(writes,2)
  rows.get('Codex-'+b)[1]=['broken']
  assert.equal((await sheets(call,a,one)).invalid,1)
  await assert.rejects(sheets(async()=>{throw Error('offline')},a,one))
})

test('one-click setup reuses a private spreadsheet or creates one on an empty search', async () => {
  const title = 'Codex Usage Monitor', mime_type = 'application/vnd.google-apps.spreadsheet'
  const file = { id: a, title, mime_type, shared: false }
  for (const results of [[file], []]) {
    const calls = []
    const id = await discover(async (tool, args) => {
      calls.push(tool)
      if (tool === 'search') {
        assert.match(args.special_filter_query_str, /'me' in owners/)
        return { results }
      }
      if (tool === 'create_file') {
        assert.deepEqual(args, {title, mime_type})
        return { fileId: a }
      }
      assert.equal(args.spreadsheet_id, a)
      return { spreadsheetId: a }
    })
    assert.equal(id,a)
    assert.deepEqual(calls, ['search', ...(results.length ? [] : ['create_file']), 'get_spreadsheet_metadata'])
  }
})

test('setup stops on shared, ambiguous, incomplete or failed searches', async () => {
  for (const response of [{ results:[{},{}] }, { results:[], next_page_token:'more' },
    { results:[{ id:a, title:'Codex Usage Monitor', mime_type:'application/vnd.google-apps.spreadsheet', shared:true }] }, {}]) {
    const calls = []
    await assert.rejects(discover(async tool => { calls.push(tool); return response }))
    assert.deepEqual(calls,['search'])
  }
  await assert.rejects(discover(async () => { throw Error('offline') }), /offline/)
})
