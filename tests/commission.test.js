import { describe, it, expect } from 'vitest';
import { detectCommissionRate, DEFAULT_COMMISSION_RATE, formatRatePct } from '../src/commission.js';

const trade = (gross, rate) => ({
  type: 'BUY',
  qty: 1,
  buyPrice: gross,
  grossAmount: gross,
  commission: Math.round(gross * rate * 100) / 100
});

describe('automatic commission rate detection', () => {
  it.each([0.0025, 0.003, 0.0035, 0.00375, 0.004, 0.0045, 0.005])('detects %s from printed commissions', (rate) => {
    const trades = [trade(132, rate), trade(1130.3, rate), trade(5000, rate), trade(26.4, rate)];
    expect(detectCommissionRate(trades)).toBeCloseTo(rate, 6);
  });

  it('detects the rate from a single small real trade (5 x 26.40, commission 0.53)', () => {
    expect(detectCommissionRate([{ type: 'BUY', qty: 5, buyPrice: 26.4, grossAmount: 132, commission: 0.53 }])).toBe(0.004);
  });

  it('falls back to the default when there are no usable trades', () => {
    expect(detectCommissionRate([])).toBe(DEFAULT_COMMISSION_RATE);
    expect(detectCommissionRate([{ type: 'BUY', qty: 1, buyPrice: 10, grossAmount: 10, commission: 0 }])).toBe(DEFAULT_COMMISSION_RATE);
  });

  it('formats percentages', () => {
    expect(formatRatePct(0.004)).toBe('0.4');
    expect(formatRatePct(0.00375)).toBe('0.375');
  });
});
