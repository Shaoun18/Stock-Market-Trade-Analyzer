import { describe, it, expect } from 'vitest';
import { computeSectorStats, computeHoldingsFooter } from '../src/utils/portfolioCalc.js';

const rows = [
  { instrument: 'A', remainingQty: 5, activeCost: 300, totalBuyCost: 300, totalSellNetProceeds: 0, realizedProfit: 0, totalNetProfit: 10, totalCommission: 1 },
  { instrument: 'B', remainingQty: 0, activeCost: 0, totalBuyCost: 100, totalSellNetProceeds: 120, realizedProfit: 20, totalNetProfit: 20, totalCommission: 1 }
];
const sectorOf = (s) => (s === 'A' ? 'BANK' : 'ENGINEERING');
const names = (statusFilter) => computeSectorStats({ rows, statusFilter, sectorOf }).map((g) => `${g.name}:${g.count}:${g.pct}`);

describe('sector chips follow the status filter', () => {
  it('all, current and sold out', () => {
    expect(names('ALL')).toEqual(['BANK:1:100', 'ENGINEERING:1:0']);
    expect(names('ACTIVE')).toEqual(['BANK:1:100']);
    expect(names('SOLD')).toEqual(['ENGINEERING:1:100']);
  });
  it('sold totals show cost and amount received, not zero', () => {
    const f = computeHoldingsFooter({ latestStatementSnapshot: null, portfolioSummary: {}, sectorFilter: 'ALL', statusFilter: 'SOLD', visibleHoldings: [rows[1]] });
    expect(f).toMatchObject({ invested: 100, value: 120, net: 20 });
  });
});
