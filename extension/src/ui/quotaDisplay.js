// @ts-check
const { cfg } = require('../settings')
const { L } = require('../i18n')

const showRemaining = () => cfg('showRemainingLimits', true)
const quotaModeLabel = () => showRemaining() ? L.limitRemaining : L.limitUsed
const displayedPercent = used => used == null ? null : (showRemaining() ? 100 - used : used)
const quotaTone = used => used >= cfg('critAt', 90) ? 'crit' : used >= cfg('warnAt', 80) ? 'warn' : 'ok'

module.exports = { showRemaining, quotaModeLabel, displayedPercent, quotaTone }
