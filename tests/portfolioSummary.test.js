import { describe, it, expect } from 'vitest';
import { computePortfolioSummary } from '../src/utils/portfolioCalc.js';

// Rows whose individually rounded costs add up to 11,368.61, while the official statement total is 11,368.59
const rows = [
  { activeCost: 6000.31, activeMarketValue: 5900, realizedProfit: 0, unrealizedProfit: -100.31 },
  { activeCost: 5368.3, activeMarketValue: 5254, realizedProfit: 0, unrealizedProfit: -114.3 }
];
const snapshot = {
  date: '2026-11-29',
  statementTotalCost: 11368.59,
  statementTotalMarketValue: 11154,
  statementUnrealized: -214.59,
  statementNetGain: -214.1
};
const base = { fullShareHoldings: rows, hasPostSnapshotTrades: false, latestStatementSnapshot: snapshot, searchQuery: '' };

describe('portfolio summary: official PDF values are the source of truth', () => {
  it('shows the exact statement cost and market value (regression: 11,368.61 vs 11,368.59)', () => {
    const s = computePortfolioSummary(base);
    expect(s.totalActiveCost).toBe(11368.59);
    expect(s.totalActiveMarketValue).toBe(11154);
    expect(s.totalNetProfit).toBe(-214.1);
    expect(s.source).toBe('statement');
    expect(s.statementDate).toBe('2026-11-29');
  });

  it('uses the statement values even if some holdings rows could not be read, and flags the mismatch', () => {
    const s = computePortfolioSummary({ ...base, fullShareHoldings: [rows[0]] });
    expect(s.totalActiveCost).toBe(11368.59);
    expect(s.rowsMismatch).toBe(true);
    expect(s.rowsCostSum).toBe(6000.31);
  });

  it('does not flag a mismatch for ordinary rounding differences', () => {
    expect(computePortfolioSummary(base).rowsMismatch).toBe(false);
  });

  it('switches to clearly labelled calculated values when trades exist after the statement date', () => {
    const s = computePortfolioSummary({ ...base, hasPostSnapshotTrades: true });
    expect(s.source).toBe('calculated');
    expect(s.totalActiveCost).toBeCloseTo(11368.61, 2);
  });

  it('uses calculated values while a search filter is active', () => {
    expect(computePortfolioSummary({ ...base, searchQuery: 'BRAC' }).source).toBe('calculated');
  });

  it('works for older stored statements that only have the unrealized figure', () => {
    const old = { date: '2026-11-29', statementUnrealized: -214.59, statementNetGain: -214.1 };
    const s = computePortfolioSummary({ ...base, latestStatementSnapshot: old });
    expect(s.totalActiveCost).toBeCloseTo(11154 + 214.59, 2);
    expect(s.source).toBe('statement');
  });

  it('never mixes statements: with no snapshot in effect everything is calculated', () => {
    expect(computePortfolioSummary({ ...base, latestStatementSnapshot: null }).source).toBe('calculated');
  });
});
