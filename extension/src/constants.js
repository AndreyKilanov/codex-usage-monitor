// @ts-check
const os = require('os')
const path = require('path')

const DIR = path.resolve(process.env.CODEX_HOME || path.join(os.homedir(), '.codex'))

module.exports = {
  DIR,
  SESS: path.join(DIR, 'sessions'),
  DAY: 86400_000,
  HOUR: 3600_000,
  KEEP_DAYS: 36,
  REPO_FALLBACK: 'https://github.com/AndreyKilanov/codex-usage-monitor',
}
