import { describe, it, expect } from 'vitest';
import {
  countTradingDays,
  isTradingWeekday,
  classifyActivity,
  summarizeMonth
} from '../src/utils/tradingCalendar.js';

describe('trading calendar (DSE/CSE: Friday and Saturday are closed)', () => {
  it('treats Friday and Saturday as non-trading days', () => {
    expect(isTradingWeekday('2026-11-12')).toBe(true); // Thursday
    expect(isTradingWeekday('2026-11-13')).toBe(false); // Friday
    expect(isTradingWeekday('2026-11-14')).toBe(false); // Saturday
    expect(isTradingWeekday('2026-11-15')).toBe(true); // Sunday
  });

  it('counts trading days dynamically for each month (regression: no static "22 Days")', () => {
    expect(countTradingDays(2026, 10)).toBe(22); // November 2026
    expect(countTradingDays(2026, 11)).toBe(23); // December 2026
    expect(countTradingDays(2027, 1)).toBe(20); // February 2027 (28 days)
  });
});

describe('activity classification', () => {
  const input = {
    trades: [{ date: '2026-11-10' }, { date: '2026-11-12' }],
    statementSnapshots: { '2026-11-12': {}, '2026-11-17': {} },
    pdfsByDate: {
      '2026-11-18': [{ docType: 'UNPARSED', status: 'NEEDS_REVIEW' }],
      '2026-11-19': [{ docType: 'PORTFOLIO_STATEMENT' }]
    }
  };
  const activity = classifyActivity(input);

  it('a portfolio upload is not a trade', () => {
    expect(activity['2026-11-17']).toEqual({ trade: false, portfolio: true, review: false });
  });
  it('a trade without a portfolio upload is only a trade', () => {
    expect(activity['2026-11-10']).toEqual({ trade: true, portfolio: false, review: false });
  });
  it('a day with both is flagged as both', () => {
    expect(activity['2026-11-12']).toEqual({ trade: true, portfolio: true, review: false });
  });
  it('an unreadable PDF kept for review is neither a trade nor a portfolio upload', () => {
    expect(activity['2026-11-18']).toEqual({ trade: false, portfolio: false, review: true });
  });
  it('a stored portfolio PDF counts as a portfolio day', () => {
    expect(activity['2026-11-19'].portfolio).toBe(true);
  });
  it('days without anything are absent', () => {
    expect(activity['2026-11-22']).toBeUndefined();
  });
});

describe('month summary', () => {
  const activity = {
    '2026-11-10': { trade: true, portfolio: false },
    '2026-11-12': { trade: true, portfolio: true },
    '2026-11-17': { trade: false, portfolio: true }
  };
  const stats = summarizeMonth({ year: 2026, month: 10, activity, today: new Date(2026, 10, 30) });

  it('separates trade, portfolio-only, both and no-activity days', () => {
    expect(stats.tradingDays).toBe(22);
    expect(stats.elapsedTradingDays).toBe(22);
    expect(stats.tradeDays).toBe(1);
    expect(stats.bothDays).toBe(1);
    expect(stats.portfolioOnlyDays).toBe(1);
    expect(stats.noActivityDays).toBe(19);
  });

  it('does not count future days as missed days', () => {
    const early = summarizeMonth({ year: 2026, month: 10, activity, today: new Date(2026, 10, 12) });
    expect(early.elapsedTradingDays).toBe(10); // Nov 1-5 and Nov 8-12 (Sun-Thu only)
    expect(early.tradingDays).toBe(22);
  });
});
