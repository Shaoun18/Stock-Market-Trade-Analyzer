// Builds brokerage-style SAMPLE PDFs that the app's own parser can read (demo account and tests).
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const brokerDate = (iso) => `${iso.slice(8)}-${MONTHS[Number(iso.slice(5, 7)) - 1]}-${iso.slice(0, 4)}`;
const m = (n) => {
  n = Math.round(n * 100) / 100 || 0; // never print -0.00 as (0.00)
  const s = Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return n < 0 ? `(${s})` : s;
};

export function statementLines(account, s) {
  return [
    'SAMPLE - not an official document',
    `${account.brokerage} Portfolio statement as on: ${brokerDate(s.date)}`,
    `Client Code : ${account.clientCode}   BO ID : ${account.boId}   DSE`,
    'Instrument  Category  Total Qty  Salable Qty  Avg Cost  Total Cost  Market Price  Market Value  Unrealized',
    ...s.holdings.map((h) => `${h.instrument} ${h.group} ${h.qty} ${h.salableQty} ${m(h.avgCostWithComm)} ${m(h.totalCostWithComm)} ${m(h.marketPrice)} ${m(h.marketValue)} ${m(h.unrealizedGainLoss)}`),
    `Total: ${m(s.statementTotalCost)} ${m(s.statementTotalMarketValue)} ${m(s.statementUnrealized)}`,
    `Total Deposit : ${m(s.totalDeposit)}`,
    `Ledger Balance/(Liabilities) : ${m(s.ledgerBalance)}`,
    `Realized Gain/(Loss) : ${m(s.statementRealized)}`,
    `Unrealized Gain/(Loss) : ${m(s.statementUnrealized)}`,
    `Net Gain/(Loss) : ${m(s.statementNetGain)}`
  ];
}

export function tradeNoteLines(account, date, trades) {
  return [
    'SAMPLE - not an official document',
    `${account.brokerage} Trade Confirmation`,
    `Client Code : ${account.clientCode}   BO ID : ${account.boId}`,
    `Trading Date : From: ${brokerDate(date)} To: ${brokerDate(date)}`,
    ...trades.map((t) => `${t.type} DSE ${t.group} ${t.instrument} ${t.qty} ${m(t.type === 'BUY' ? t.buyPrice : t.sellPrice)} ${m(t.grossAmount)} ${m(t.commission)} 0.00 ${m(t.netTotal)}`)
  ];
}

export function linesToPdf(jsPDF, lines) {
  const doc = new jsPDF({ orientation: 'landscape' });
  doc.setFontSize(10);
  const perPage = 27;
  lines.forEach((line, i) => {
    if (i && i % perPage === 0) {
      doc.addPage();
      doc.setFontSize(10);
    }
    doc.text(line, 12, 14 + (i % perPage) * 7);
  });
  return doc.output('arraybuffer');
}
