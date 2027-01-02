import { describe, it, expect } from 'vitest';
import { jsPDF } from 'jspdf';
import { linesToPdf, statementLines } from '../src/utils/samplePdfs.js';
import { mergeImportedTrades } from '../src/utils/tradeCsv.js';
import { DEMO_STATEMENT_SNAPSHOTS, DEMO_ACCOUNT } from '../src/demoData.js';

describe('review fixes', () => {
  it('long sample PDFs continue on a new page', () => {
    const text = Buffer.from(linesToPdf(jsPDF, Array.from({ length: 60 }, (_, i) => `row ${i}`))).toString('latin1');
    expect(text).toContain('/Count 3');
  });
  it('tiny negative rounding prints as 0.00', () => {
    const snap = Object.values(DEMO_STATEMENT_SNAPSHOTS)[0];
    const lines = statementLines(DEMO_ACCOUNT, { ...snap, statementNetGain: -0.0001 });
    expect(lines.at(-1)).toBe('Net Gain/(Loss) : 0.00');
  });
  it('per-share unrealized values add up to the statement total', () => {
    for (const s of Object.values(DEMO_STATEMENT_SNAPSHOTS)) {
      expect(Math.abs(s.holdings.reduce((a, h) => a + h.unrealizedGainLoss, 0) - s.statementUnrealized)).toBeLessThan(0.005);
    }
  });
  it('identical fills inside one trade note are both kept', () => {
    const t = { id: 'x', date: '2026-01-05', type: 'BUY', instrument: 'AAA', qty: 10, buyPrice: 5 };
    const { merged } = mergeImportedTrades([], [t, { ...t }]);
    expect(merged.map((m) => m.id)).toEqual(['x', 'x-2']);
  });
});
