import { describe, it, expect } from 'vitest';
import { INITIAL_DEMO_TRADES as trades, DEMO_STATEMENT_SNAPSHOTS as snaps, DEMO_MARKET_PRICES as prices } from '../src/demoData.js';
import { computeFullShareHoldings, computePortfolioSummary } from '../src/utils/portfolioCalc.js';
import { isTradingWeekday } from '../src/utils/tradingCalendar.js';

const dates = Object.keys(snaps).sort();
const rowsAt = (date, snapshot, px) =>
  computeFullShareHoldings({ asOfPrices: px, asOfTrades: trades.filter((t) => t.date <= date), commRate: 0.004, latestStatementSnapshot: snapshot, searchQuery: '' });

describe('one-year demo data', () => {
  it('spans 2026 on trading days only, with profit and loss sales', () => {
    expect(trades[0].date.startsWith('2026-01')).toBe(true);
    expect(trades.at(-1).date.startsWith('2026-12')).toBe(true);
    expect(trades.every((t) => isTradingWeekday(t.date))).toBe(true);
    const sales = rowsAt(dates.at(-1), snaps[dates.at(-1)], prices).flatMap((r) => r.sales);
    expect(sales.some((s) => s.realized > 0)).toBe(true);
    expect(sales.some((s) => s.realized < 0)).toBe(true);
  });

  it('never oversells and never spends more cash than deposited', () => {
    const held = {};
    for (const t of trades) {
      held[t.instrument] = (held[t.instrument] || 0) + (t.type === 'BUY' ? t.qty : -t.qty);
      expect(held[t.instrument]).toBeGreaterThanOrEqual(0);
    }
    expect(dates.every((d) => snaps[d].ledgerBalance >= 0)).toBe(true);
  });

  it('every weekly statement matches the app calculation made from the trades alone', () => {
    for (const d of dates) {
      const rows = rowsAt(d, null, Object.fromEntries(snaps[d].holdings.map((h) => [h.instrument, h.marketPrice])));
      const cost = rows.reduce((a, r) => a + r.activeCost, 0);
      const realized = rows.reduce((a, r) => a + r.realizedProfit, 0);
      expect(Math.abs(cost - snaps[d].statementTotalCost)).toBeLessThan(0.5);
      expect(Math.abs(realized - snaps[d].statementRealized)).toBeLessThan(0.5);
    }
  });

  it('the latest view shows official totals without a mismatch warning', () => {
    const snap = snaps[dates.at(-1)];
    const s = computePortfolioSummary({ fullShareHoldings: rowsAt(dates.at(-1), snap, prices), hasPostSnapshotTrades: false, latestStatementSnapshot: snap, searchQuery: '' });
    expect(s.source).toBe('statement');
    expect(s.rowsMismatch).toBe(false);
  });
});

describe('moving-average cost', () => {
  it('a re-buy after selling everything does not inherit the old price', () => {
    const t = (i, type, price) => ({ id: `${i}`, date: `2026-01-0${i}`, type, instrument: 'AAA', qty: 100, buyPrice: type === 'BUY' ? price : 0, sellPrice: type === 'SELL' ? price : 0, commission: 0.0001 });
    const [row] = computeFullShareHoldings({ asOfPrices: {}, asOfTrades: [t(1, 'BUY', 10), t(2, 'SELL', 12), t(3, 'BUY', 20), t(4, 'SELL', 21)], commRate: 0.004, latestStatementSnapshot: null, searchQuery: '' });
    expect(row.realizedProfit).toBeCloseTo(300, 1);
  });
});
