// @ts-check
const vscode = require('vscode')
const fs = require('fs')
const path = require('path')

function findCodex() {
  const platform = { win32: 'windows', darwin: 'macos', linux: 'linux' }[process.platform]
  const arch = { x64: 'x86_64', arm64: 'aarch64' }[process.arch]
  const exe = platform === 'windows' ? 'codex.exe' : 'codex'
  const installed = vscode.extensions.getExtension('openai.chatgpt')
  const candidates = []
  if (installed && platform && arch) {
    candidates.push(path.join(installed.extensionPath, 'bin', `${platform}-${arch}`, exe))
  }
  for (const raw of (process.env.PATH || '').split(path.delimiter)) {
    const dir = raw.replace(/^"(.*)"$/, '$1')
    if (path.isAbsolute(dir)) candidates.push(path.join(dir, exe))
  }
  return candidates.find(file => {
    try {
      fs.accessSync(file, fs.constants.X_OK)
      return fs.statSync(file).isFile()
    } catch { return false }
  })
}

module.exports = { findCodex }
