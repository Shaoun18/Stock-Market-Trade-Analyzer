import { describe, it, expect } from 'vitest';
import { isAfterSnapshot } from '../src/utils/snapshotRules.js';

const snapshot = { date: '2026-12-06', ledgerBalance: 391.56 };

describe('is a trade already included in the Portfolio Statement?', () => {
  it('a later date is always after the statement', () => {
    expect(isAfterSnapshot({ date: '2026-12-07' }, snapshot)).toBe(true);
  });
  it('an earlier date is never after the statement', () => {
    expect(isAfterSnapshot({ date: '2026-12-05' }, snapshot)).toBe(false);
  });
  it('same day: the statement ledger equals the note OPENING balance, so the trade is after the statement', () => {
    expect(isAfterSnapshot({ date: '2026-12-06', noteOpeningBalance: 391.56, noteClosingBalance: 441.13 }, snapshot)).toBe(true);
  });
  it('same day: the statement ledger equals the note CLOSING balance, so the trade is already included', () => {
    expect(isAfterSnapshot({ date: '2026-12-06', noteOpeningBalance: 100, noteClosingBalance: 391.56 }, snapshot)).toBe(false);
  });
  it('same day without balances: treated as included (previous behaviour)', () => {
    expect(isAfterSnapshot({ date: '2026-12-06' }, snapshot)).toBe(false);
  });
  it('no statement: nothing is "after"', () => {
    expect(isAfterSnapshot({ date: '2026-12-06' }, null)).toBe(false);
  });
});
