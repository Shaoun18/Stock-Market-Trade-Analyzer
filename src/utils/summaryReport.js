// Builds the data model of the Buying & Selling Summary report (pure functions, no PDF library).

const pad = (n) => String(n).padStart(2, '0');
const toKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

export const money = (n) =>
  Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/** Date range shown on the report, matching the filter rules of the Summary tab. */
export function getSummaryRange({ filter, anchorDate, customStart, customEnd, trades = [] }) {
  const dates = trades.map((t) => t.date).sort();
  if (filter === 'CUSTOM') {
    return { start: customStart || dates[0] || '', end: customEnd || dates[dates.length - 1] || '', label: 'Custom Date Range' };
  }
  const days = filter === '1Y' ? 366 : 31;
  const end = anchorDate instanceof Date ? anchorDate : new Date(anchorDate);
  const start = new Date(end.getTime() - days * 24 * 60 * 60 * 1000);
  return { start: toKey(start), end: toKey(end), label: filter === '1Y' ? 'Last 1 Year' : 'Last 1 Month' };
}

const TYPE_LABEL = { ALL: 'All shares', BUY: 'Bought shares', SOLD: 'Sold shares' };

/** Turns the on-screen summary into the report model used by the PDF template. */
export function buildSummaryReport({ account = {}, range, tradeTypeFilter = 'ALL', stats, rows, commRateLabel, allTrades = [], generatedAt = new Date() }) {
  const sorted = [...rows].sort((a, b) => a.instrument.localeCompare(b.instrument));
  const realized = sorted.reduce((a, r) => a + (r.soldQty > 0 ? r.realizedNetProfit : 0), 0);
  const commission = sorted.reduce((a, r) => a + r.totalComm, 0);
  const signed = (n) => `${n >= 0 ? '+' : '-'}${money(Math.abs(n))}`;

  // Share movement ledger (opening balance, each buy/sell, closing balance), like a BO account statement
  const ledger = [];
  for (const share of sorted.map((r) => r.instrument)) {
    const own = allTrades.filter((t) => t.instrument.toUpperCase() === share).sort((a, b) => a.date.localeCompare(b.date));
    const sign = (t) => (t.type === 'BUY' ? 1 : -1) * Number(t.qty);
    let balance = own.filter((t) => range.start && t.date < range.start).reduce((a, t) => a + sign(t), 0);
    ledger.push([share, range.start || '-', 'Opening balance', '', String(balance), '-']);
    for (const t of own.filter((x) => (!range.start || x.date >= range.start) && (!range.end || x.date <= range.end))) {
      balance += sign(t);
      ledger.push(['', t.date, `${t.type === 'BUY' ? 'Buy' : 'Sell'} at Tk. ${money(t.type === 'BUY' ? t.buyPrice : t.sellPrice)}`, String(t.qty), String(balance), t.type === 'BUY' ? 'CR' : 'DR']);
    }
    ledger.push(['', range.end || '-', 'Closing balance', '', String(balance), '-']);
  }

  return {
    brokerage: account.brokerage || 'DSE Portfolio',
    ledgerColumns: ['Share', 'Date', 'Particulars', 'Qty', 'Balance', 'CR / DR'],
    ledger,
    title: 'Buying & Selling Summary',
    account: [
      ['Investor', account.name || '-'],
      ['Client code', account.clientCode || '-'],
      ['BO ID', account.boId || '-'],
      ['Brokerage', account.brokerage || '-']
    ],
    period: `${range.label}: ${range.start || '-'} to ${range.end || '-'}`,
    filterLabel: TYPE_LABEL[tradeTypeFilter] || TYPE_LABEL.ALL,
    kpis: [
      { label: 'Shares bought', value: String(stats.boughtQty || 0), sub: `Buy value Tk. ${money(stats.boughtValue)}` },
      { label: 'Shares sold', value: String(stats.soldQty || 0), sub: `Sell value Tk. ${money(stats.soldValue)}` },
      { label: `Commission (${commRateLabel}%)`, value: `Tk. ${money(stats.totalComm)}`, sub: `${(stats.buys || []).length + (stats.sells || []).length} orders` },
      { label: 'Realized profit / loss', value: `${realized >= 0 ? '+' : '-'}Tk. ${money(Math.abs(realized))}`, sub: 'On shares sold in this period', tone: realized >= 0 ? 'profit' : 'loss' }
    ],
    columns: ['Share', 'Gr', 'Bought', 'Avg buy', 'Buy date(s)', 'Sold', 'Sell price', 'Sold date(s)', 'Commission', 'Profit / loss'],
    rows: sorted.map((r) => [
      r.instrument,
      r.group,
      r.boughtQty ? String(r.boughtQty) : '-',
      r.boughtQty || r.soldQty ? money(r.rangeAvgBuyPrice) : '-',
      r.buyDates.join(', ') || '-',
      r.soldQty ? String(r.soldQty) : '-',
      r.soldQty ? money(r.avgSellPrice) : '-',
      r.sellDates.join(', ') || '-',
      money(r.totalComm),
      r.soldQty ? signed(r.realizedNetProfit) : 'Holding'
    ]),
    totals: [
      'TOTAL', '', String(sorted.reduce((a, r) => a + r.boughtQty, 0)), '', '',
      String(sorted.reduce((a, r) => a + r.soldQty, 0)), '', '', money(commission), signed(realized)
    ],
    notes: [
      'Amounts in Tk. Commission uses the figures printed on your trade notes.',
      'These values are calculated from your stored trades. Official statement values are in the original brokerage PDFs.'
    ],
    generatedAt: `${toKey(generatedAt)} ${pad(generatedAt.getHours())}:${pad(generatedAt.getMinutes())}`,
    fileName: `DSE-Summary_${(account.clientCode || 'account').replace(/[^A-Za-z0-9_-]/g, '')}_${range.start}_to_${range.end}`
  };
}
