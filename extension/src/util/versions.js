// @ts-check
const { REPO_FALLBACK } = require('../constants')

const packageJson = () => {
  try {
    return require('../../package.json')
  } catch {
    return {}
  }
}

const extensionVersion = () => String(packageJson().version || '?')

const repoUrl = () => {
  const url = String((packageJson().repository || {}).url || '').replace(/\.git$/, '')
  return /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/.test(url) ? url : REPO_FALLBACK
}

module.exports = { extensionVersion, repoUrl }
