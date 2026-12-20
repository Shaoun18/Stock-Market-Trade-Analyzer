// Trading-calendar logic for the Bangladesh stock markets (DSE and CSE).
// Friday and Saturday are the weekly non-trading days; every other weekday is counted dynamically.
// Public holidays are not known to the app, so they are not subtracted.

const NON_TRADING_WEEKDAYS = new Set([5, 6]); // 5 = Friday, 6 = Saturday
const pad = (n) => String(n).padStart(2, '0');

export const toDateKey = (year, monthIndex, day) => `${year}-${pad(monthIndex + 1)}-${pad(day)}`;

// True when the given "YYYY-MM-DD" date is a regular trading weekday (Sunday to Thursday)
export function isTradingWeekday(dateKey) {
  const [y, m, d] = dateKey.split('-').map(Number);
  return !NON_TRADING_WEEKDAYS.has(new Date(y, m - 1, d).getDay());
}

export function daysInMonth(year, monthIndex) {
  return new Date(year, monthIndex + 1, 0).getDate();
}

// Number of regular trading weekdays in a month (calculated, never hard-coded)
export function countTradingDays(year, monthIndex) {
  let count = 0;
  for (let day = 1; day <= daysInMonth(year, monthIndex); day += 1) {
    if (isTradingWeekday(toDateKey(year, monthIndex, day))) count += 1;
  }
  return count;
}

/**
 * Builds a map: date -> { trade, portfolio, review }
 *  - trade:     at least one buy/sell trade was recorded on that date
 *  - portfolio: a Portfolio Statement was uploaded for that date (this is NOT a trade)
 *  - review:    an unreadable PDF was kept for manual review on that date
 */
export function classifyActivity({ trades = [], statementSnapshots = {}, pdfsByDate = {} }) {
  const activity = {};
  const touch = (date) => (activity[date] ||= { trade: false, portfolio: false, review: false });

  for (const t of trades) if (t?.date) touch(t.date).trade = true;
  for (const date of Object.keys(statementSnapshots)) touch(date).portfolio = true;
  for (const [date, list] of Object.entries(pdfsByDate)) {
    if (!Array.isArray(list)) continue;
    for (const e of list) {
      if (e?.docType === 'PORTFOLIO_STATEMENT') touch(date).portfolio = true;
      if (e?.status === 'NEEDS_REVIEW') touch(date).review = true;
    }
  }
  return activity;
}

/**
 * Month statistics, counted over regular trading days that have already happened (up to `today`).
 * A portfolio upload never counts as a trading day.
 */
export function summarizeMonth({ year, month, activity, today = new Date() }) {
  const todayKey = toDateKey(today.getFullYear(), today.getMonth(), today.getDate());
  const stats = {
    tradingDays: countTradingDays(year, month),
    elapsedTradingDays: 0,
    tradeDays: 0, // trade only
    portfolioOnlyDays: 0, // portfolio upload without a trade
    bothDays: 0,
    noActivityDays: 0
  };
  for (let day = 1; day <= daysInMonth(year, month); day += 1) {
    const key = toDateKey(year, month, day);
    if (!isTradingWeekday(key) || key > todayKey) continue;
    stats.elapsedTradingDays += 1;
    const a = activity[key];
    if (a?.trade && a?.portfolio) stats.bothDays += 1;
    else if (a?.trade) stats.tradeDays += 1;
    else if (a?.portfolio) stats.portfolioOnlyDays += 1;
    else stats.noActivityDays += 1;
  }
  return stats;
}
