import { describe, it, expect } from 'vitest';
import { getSummaryRange, buildSummaryReport } from '../src/utils/summaryReport.js';

const rows = [
  { instrument: 'BBB', group: 'A', boughtQty: 0, rangeAvgBuyPrice: 40, buyDates: [], soldQty: 10, avgSellPrice: 48.1, sellDates: ['2026-12-06'], totalComm: 1.92, realizedNetProfit: 38.32 },
  { instrument: 'AAA', group: 'B', boughtQty: 3, rangeAvgBuyPrice: 143.17, buyDates: ['2026-12-06'], soldQty: 0, avgSellPrice: 0, sellDates: [], totalComm: 1.71, realizedNetProfit: 0 }
];
const stats = { boughtQty: 3, boughtValue: 427.8, soldQty: 10, soldValue: 481, totalComm: 3.63, buys: [1], sells: [1] };

describe('summary report', () => {
  it('uses the selected range', () => {
    expect(getSummaryRange({ filter: '1M', anchorDate: new Date('2026-12-21') })).toMatchObject({ start: '2026-11-20', end: '2026-12-21' });
    expect(getSummaryRange({ filter: 'CUSTOM', customStart: '2026-12-01', customEnd: '2026-12-10' })).toMatchObject({ start: '2026-12-01', end: '2026-12-10' });
    expect(getSummaryRange({ filter: 'CUSTOM', trades: [{ date: '2026-11-02' }, { date: '2026-12-09' }] })).toMatchObject({ start: '2026-11-02', end: '2026-12-09' });
  });
  it('builds rows, totals and a safe file name', () => {
    const r = buildSummaryReport({ account: { name: 'X', clientCode: 'BR/8576' }, range: { start: '2026-12-01', end: '2026-12-10', label: 'Custom Date Range' }, stats, rows, commRateLabel: '0.4' });
    expect(r.rows.map((x) => x[0])).toEqual(['AAA', 'BBB']);
    expect([r.rows[0][9], r.rows[1][9], r.totals[8], r.totals[9]]).toEqual(['Holding', '+38.32', '3.63', '+38.32']);
    expect(r.fileName).toBe('DSE-Summary_BR8576_2026-12-01_to_2026-12-10');
  });
});
