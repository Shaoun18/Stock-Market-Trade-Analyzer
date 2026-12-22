import { describe, it, expect } from 'vitest';
import { extractTradeRows, extractOfficialTotals } from '../src/pdfParser.js';

const opts = { date: '2026-12-02', sourcePdf: 'Trade_Confirmation_New-BR8576.pdf' };

describe('trade rows from a Trade Confirmation', () => {
  it('reads a symbol that the PDF wrapped onto two lines (regression: JAMUNABAN K)', () => {
    const text = 'Public BUY DSE A JAMUNABAN K 5 26.40 132.00 0.53 0.00 132.53 Total Buy(TK.) : 132.00';
    const [t] = extractTradeRows(text, opts);
    expect(t).toMatchObject({ instrument: 'JAMUNABANK', type: 'BUY', qty: 5, buyPrice: 26.4, grossAmount: 132, commission: 0.53, netTotal: 132.53, group: 'A' });
  });

  it('reads buy and sell rows, with or without market/exchange columns', () => {
    const text = 'BUY DSE A BRACBANK 17 66.20 1,125.40 4.50 0.00 1,129.90  SELL B BDTHAIFOOD 3 21.30 63.90 0.26 0.00 63.64 SELL SQURPHARMA 10 208.5 2,085.00 8.34 0.00 2,076.66';
    const rows = extractTradeRows(text.replace('208.5 ', '208.50 '), opts);
    expect(rows.map((r) => `${r.type}:${r.instrument}:${r.qty}`)).toEqual(['BUY:BRACBANK:17', 'SELL:BDTHAIFOOD:3', 'SELL:SQURPHARMA:10']);
    expect(rows[1].sellPrice).toBe(21.3);
    expect(rows[1].buyPrice).toBe(0);
  });

  it('fills a missing/zero commission using the rate printed on the other rows', () => {
    const text = 'BUY A AAA 100 10.00 1,000.00 2.50 0.00 1,002.50  BUY A BBB 100 20.00 2,000.00 0.00 0.00 2,000.00';
    const rows = extractTradeRows(text, opts);
    expect(rows[1].commission).toBe(5); // 0.25% detected from row 1
  });

  it('returns no rows when nothing matches (the app then keeps the file for review)', () => {
    expect(extractTradeRows('Order executed: bought five shares of ABCD at 25.10', opts)).toEqual([]);
  });
});

describe('official statement totals', () => {
  it('uses the printed Total row when it is consistent (11,368.59 / 11,154.00 / (214.59))', () => {
    const text = 'Total: 11,368.59 11,154.00 (214.59) Available Balance/(Loan) : 41.90';
    expect(extractOfficialTotals(text, -214.59)).toMatchObject({ statementTotalCost: 11368.59, statementTotalMarketValue: 11154 });
  });

  it('ignores a Total row that does not add up and falls back to market value - unrealized', () => {
    const text = 'Total: 999.00 111.00 (5.00)  Market value of Securities : 11,154.00';
    expect(extractOfficialTotals(text, -214.59)).toMatchObject({ statementTotalCost: 11368.59, statementTotalMarketValue: 11154 });
  });

  it('does not mistake the sector table total for the holdings total', () => {
    const text = 'Total: 11,368.59 100.01  Total: 11,368.59 11,154.00 (214.59)';
    expect(extractOfficialTotals(text, -214.59).statementTotalMarketValue).toBe(11154);
  });
});

describe('trade note without an "Accrued Interest" column (06-Dec-2026 layout)', () => {
  const text =
    'Trading Date : From: 06-Dec-2026 To: 06-Dec-2026 With reference to your order no ... ' +
    'Market Transaction Type Exchange Category Instrument Name Total Qty. Avg. Rate(Tk.) Amount(Tk.) Comm(Tk.) Balance(Tk.) ' +
    'Public BUY DSE A BXPHARMA 3 142.60 427.80 1.71 429.51 Total Buy(TK.) : 427.80 Add Comm(TK.) : 1.71 Receivable From Client(TK.) : 429.51 ' +
    'Market Transaction Type Exchange Category Instrument Name Total Qty. Avg. Rate(Tk.) Amount(Tk.) Comm(Tk.) Balance(Tk.) ' +
    'Public SELL DSE A ASIAPACINS 10 48.10 481.00 1.92 479.08 Total Sale(Tk.) : 481.00 Sale Comm(Tk.) : 1.92 Payable to Client(Tk.) : 479.08 ' +
    'Opening Balance(Tk.) : 391.56 Closing Balance(Tk.) : 441.13';
  const rows = extractTradeRows(text, { ...opts, date: '2026-12-06', openingBalance: 391.56, closingBalance: 441.13 });

  it('reads both the buy and the sell row (regression: the note was not read at all)', () => {
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({ type: 'BUY', instrument: 'BXPHARMA', qty: 3, buyPrice: 142.6, grossAmount: 427.8, commission: 1.71, netTotal: 429.51 });
    expect(rows[1]).toMatchObject({ type: 'SELL', instrument: 'ASIAPACINS', qty: 10, sellPrice: 48.1, grossAmount: 481, commission: 1.92, netTotal: 479.08 });
  });

  it('keeps the balances printed on the note for the same-day statement rule', () => {
    expect(rows[0]).toMatchObject({ noteOpeningBalance: 391.56, noteClosingBalance: 441.13 });
  });

  it('still reads the older layout that has the accrued-interest column', () => {
    const old = 'Public BUY DSE A JAMUNABAN K 5 26.40 132.00 0.53 0.00 132.53';
    expect(extractTradeRows(old, opts)[0]).toMatchObject({ instrument: 'JAMUNABANK', commission: 0.53, netTotal: 132.53 });
  });
});
