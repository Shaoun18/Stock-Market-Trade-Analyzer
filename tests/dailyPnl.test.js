import { describe, it, expect } from 'vitest';
import { computeDailyPnl, pnlSign, countPnlDays } from '../src/utils/dailyPnl.js';

const pnl = computeDailyPnl({
  '2026-12-17': { statementNetGain: 54.63 },
  '2026-12-21': { statementNetGain: -130.97 },
  '2026-12-22': { statementNetGain: -90 },
  '2026-12-23': { ledgerBalance: 5 } // no profit figures: no marker
});

describe('calendar profit / loss markers', () => {
  it('marks a day by the total net gain on that statement', () => {
    expect(pnlSign(pnl['2026-12-17'], 'TOTAL')).toBe('profit');
    expect(pnlSign(pnl['2026-12-21'], 'TOTAL')).toBe('loss');
    expect(pnl['2026-12-23']).toBeUndefined();
  });
  it('can mark by the change since the previous statement', () => {
    expect(pnl['2026-12-21'].change).toBe(-185.6);
    expect(pnlSign(pnl['2026-12-22'], 'DAILY')).toBe('profit'); // still a total loss, but better than before
    expect(pnlSign(pnl['2026-12-17'], 'DAILY')).toBeNull(); // first statement: nothing to compare with
  });
  it('counts profit and loss days per month', () => {
    expect(countPnlDays(pnl, 2026, 11, 'TOTAL')).toEqual({ profit: 1, loss: 2 });
    expect(countPnlDays(pnl, 2026, 10, 'TOTAL')).toEqual({ profit: 0, loss: 0 });
  });
});
