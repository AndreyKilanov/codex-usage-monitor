// @ts-check
const { L } = require('../i18n')

function windows(usage) {
  const order = { five_hour: 0, seven_day: 1 }
  return usage.limits.map(window => ({ ...window, p: window.percentUsed }))
    .sort((a, b) => (order[a.kind] ?? 9) - (order[b.kind] ?? 9))
}

const nameOf = kind => kind === 'five_hour' ? L.win5 : L.winWeek

module.exports = { windows, nameOf }
