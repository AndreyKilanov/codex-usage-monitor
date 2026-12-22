// @ts-check
const vscode = require('vscode')

const cfg = (key, fallback) => vscode.workspace.getConfiguration('codexUsage').get(key, fallback)

module.exports = { cfg }
