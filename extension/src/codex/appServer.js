// @ts-check
const { spawn } = require('child_process')
const path = require('path')

const TIMEOUT_MS = 15_000
const MAX_REPLY_LENGTH = 1024 * 1024

/**
 * Reads account limits over a temporary stdio connection.
 * @param {string} executable
 * @param {string} version
 * @param {AbortSignal} signal
 * @returns {Promise<any>}
 */
function readAccountLimits(executable, version, signal) {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(new Error('Cancelled'))
    const child = spawn(executable, ['app-server'], {
      cwd: path.dirname(executable),
      stdio: ['pipe', 'pipe', 'ignore'],
      windowsHide: true,
    })
    let ready = false
    let finished = false
    let buffer = ''
    let length = 0

    function finish(error, result = null) {
      if (finished) return
      finished = true
      clearTimeout(timer)
      signal.removeEventListener('abort', cancel)
      child.stdin.destroy()
      child.kill()
      if (error) return reject(error)
      resolve(result)
    }

    const cancel = () => finish(new Error('Cancelled'))
    const timer = setTimeout(() => finish(new Error('Codex request timed out')), TIMEOUT_MS)
    const send = request => child.stdin.write(JSON.stringify(request) + '\n')
    signal.addEventListener('abort', cancel, { once: true })
    child.on('error', finish)
    child.stdin.on('error', finish)
    child.stdout.on('error', finish)
    child.on('close', () => finish(new Error('Codex App Server closed the connection')))

    child.stdout.setEncoding('utf8').on('data', chunk => {
      if (finished) return
      length += chunk.length
      if (length > MAX_REPLY_LENGTH) return finish(new Error('Codex response exceeded the size limit'))
      buffer += chunk
      const lines = buffer.split('\n')
      buffer = lines.pop() ?? ''
      for (const line of lines) {
        let reply
        try { reply = JSON.parse(line) } catch { continue }
        if (reply?.method) continue
        if (reply?.id === 0 && !ready) {
          if (!reply.result || reply.error) return finish(new Error('Codex initialization failed'))
          ready = true
          send({ method: 'initialized', params: {} })
          send({ id: 1, method: 'account/rateLimits/read' })
        } else if (ready && reply?.id === 1) {
          if (reply.error || !reply.result) return finish(new Error('Codex rejected the account limits request'))
          return finish(null, reply.result)
        }
      }
    })
    send({ id: 0, method: 'initialize', params: {
      clientInfo: { name: 'codex_usage_monitor', title: 'Codex Usage Monitor', version },
    } })
  })
}

module.exports = { readAccountLimits }
