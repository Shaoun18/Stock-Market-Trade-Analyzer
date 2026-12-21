import { describe, it, expect } from 'vitest';
import { computeFullShareHoldings } from '../src/utils/portfolioCalc.js';

const snapshot = {
  date: '2026-12-06',
  ledgerBalance: 391.56,
  holdings: [
    { instrument: 'ASIAPACINS', group: 'A', qty: 10, salableQty: 10, avgCostWithComm: 44.08, totalCostWithComm: 440.76, marketPrice: 43.4, marketValue: 434, unrealizedGainLoss: -6.76 },
    { instrument: 'BXPHARMA', group: 'A', qty: 12, salableQty: 10, avgCostWithComm: 148.89, totalCostWithComm: 1786.72, marketPrice: 142.8, marketValue: 1713.6, unrealizedGainLoss: -73.12 }
  ]
};
// Trades from the 06-Dec-2026 note; the statement ledger (391.56) equals the note's opening balance,
// so the statement was produced BEFORE these trades.
const note = { noteOpeningBalance: 391.56, noteClosingBalance: 441.13, date: '2026-12-06', group: 'A' };
const trades = [
  { ...note, id: 'b', type: 'BUY', instrument: 'BXPHARMA', qty: 3, buyPrice: 142.6, sellPrice: 0, grossAmount: 427.8, commission: 1.71 },
  { ...note, id: 's', type: 'SELL', instrument: 'ASIAPACINS', qty: 10, buyPrice: 0, sellPrice: 48.1, grossAmount: 481, commission: 1.92 }
];
const run = () =>
  Object.fromEntries(
    computeFullShareHoldings({ asOfPrices: { ASIAPACINS: 43.4, BXPHARMA: 142.8 }, asOfTrades: trades, commRate: 0.004, latestStatementSnapshot: snapshot, searchQuery: '' }).map((r) => [r.instrument, r])
  );

describe('shares bought before the first trade note, then traded after the statement', () => {
  const rows = run();

  it('a statement holding sold later uses the statement cost (regression: sale profit was shown as a loss)', () => {
    expect(rows.ASIAPACINS.remainingQty).toBe(0);
    expect(rows.ASIAPACINS.realizedProfit).toBeCloseTo(479.08 - 440.76, 2); // 38.32
  });

  it('a later buy is added on top of the statement holding', () => {
    expect(rows.BXPHARMA.remainingQty).toBe(15);
    expect(rows.BXPHARMA.activeCost).toBeCloseTo(1786.72 + 429.51, 2);
  });
});
