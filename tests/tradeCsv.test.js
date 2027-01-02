import { describe, it, expect } from 'vitest';
import { parseTradesCsv, tradesToCsv, mergeImportedTrades, CSV_TEMPLATE } from '../src/utils/tradeCsv.js';

describe('CSV import', () => {
  it('reads the downloadable template and fills a blank commission with the detected rate', () => {
    const { trades, errors } = parseTradesCsv(CSV_TEMPLATE, { commRate: 0.004 });
    expect(errors).toEqual([]);
    expect(trades[0]).toMatchObject({ type: 'BUY', instrument: 'BRACBANK', qty: 10, buyPrice: 66.2, commission: 2.65, netTotal: 664.65 });
    expect(trades[1]).toMatchObject({ type: 'SELL', sellPrice: 68.1, commission: 1.36, netTotal: 339.14 });
  });
  it('rejects invalid rows with their line number and keeps the good ones', () => {
    const { trades, errors } = parseTradesCsv('date,type,symbol,qty,price\n2026-12-01,BUY,AAA,5,10\n2026-02-30,BUY,AAA,5,10\n2026-12-01,HOLD,AAA,5,10\n2026-12-01,BUY,AAA,-1,10\n');
    expect(trades).toHaveLength(1);
    expect(errors.map((e) => e.line)).toEqual([3, 4, 5]);
  });
  it('refuses a file without the required columns', () => {
    expect(parseTradesCsv('name,amount\nx,1').errors[0].message).toContain('Missing column');
  });
  it('does not duplicate trades that already exist from a PDF', () => {
    const existing = [{ id: 'tr-1', date: '2026-12-01', type: 'BUY', instrument: 'AAA', qty: 5, buyPrice: 10 }];
    const { trades } = parseTradesCsv('date,type,symbol,qty,price\n2026-12-01,BUY,AAA,5,10\n2026-12-01,BUY,AAA,5,10\n');
    const r = mergeImportedTrades(existing, trades);
    expect([r.duplicates, r.added]).toEqual([1, 1]); // the PDF trade absorbs one row, the second order is kept
    expect(new Set(r.merged.map((t) => t.id)).size).toBe(r.merged.length);
  });
  it('round-trips through export', () => {
    const { trades } = parseTradesCsv(CSV_TEMPLATE);
    const again = parseTradesCsv(tradesToCsv(trades));
    expect(again.errors).toEqual([]);
    expect(mergeImportedTrades(trades, again.trades).added).toBe(0);
  });
  it('neutralises spreadsheet formulas in exported text', () => {
    const csv = tradesToCsv([{ date: '2026-12-01', type: 'BUY', instrument: '=HYPERLINK("x")', group: 'A', qty: 1, buyPrice: 1, commission: 0 }]);
    expect(csv).toContain(`"'=HYPERLINK(""x"")"`);
  });
});
