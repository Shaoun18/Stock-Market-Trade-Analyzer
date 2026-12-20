import { describe, it, expect } from 'vitest';
import { buildSectorMap } from '../src/sectors.js';

describe('sector mapping', () => {
  it('uses the built-in dictionary', () => {
    const map = buildSectorMap([{ instrument: 'BRACBANK', totalCostWithComm: 100 }], []);
    expect(map.BRACBANK).toBe('BANK');
  });

  it('infers the sector of an unknown share from the statement sector amounts', () => {
    const holdings = [
      { instrument: 'BRACBANK', totalCostWithComm: 1000 },
      { instrument: 'NEWCO', totalCostWithComm: 250.5 }
    ];
    const sectors = [
      { name: 'BANK', amount: 1000, pct: 80 },
      { name: 'SERVICES', amount: 250.5, pct: 20 }
    ];
    expect(buildSectorMap(holdings, sectors).NEWCO).toBe('SERVICES');
  });
});
