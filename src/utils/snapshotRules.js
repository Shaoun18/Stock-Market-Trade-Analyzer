// Rules that decide whether a trade is already included in a Portfolio Statement.

const EPS = 0.015;

/**
 * True when the trade happened after the statement was produced.
 *  - A trade on a later date is always after the statement.
 *  - A trade on the same date is after the statement only when the printed balances prove it:
 *    the statement's ledger balance equals the trade note's OPENING balance (the statement was produced before
 *    the day's trades) and differs from its CLOSING balance.
 * Limitation: if several trade notes exist for the same day, only the first one of the day (whose opening balance
 * equals the ledger balance) is recognised.
 */
export function isAfterSnapshot(trade, snapshot) {
  if (!snapshot || !trade) return false;
  if (trade.date > snapshot.date) return true;
  if (trade.date !== snapshot.date) return false;
  const open = trade.noteOpeningBalance;
  const close = trade.noteClosingBalance;
  const ledger = snapshot.ledgerBalance;
  if (![open, close, ledger].every((v) => typeof v === 'number' && Number.isFinite(v))) return false;
  return Math.abs(open - ledger) < EPS && Math.abs(close - ledger) >= EPS;
}
