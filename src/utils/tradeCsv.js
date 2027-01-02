// CSV export / import of trades, using a fixed template.

export const CSV_HEADER = ['date', 'type', 'symbol', 'group', 'qty', 'price', 'commission'];

export const CSV_TEMPLATE =
  [CSV_HEADER.join(','), '2026-12-01,BUY,BRACBANK,A,10,66.20,', '03-December-2026,SELL,BRACBANK,A,5,68.10,1.36'].join('\r\n') + '\r\n';

const escapeCell = (value) => {
  let v = String(value ?? '');
  // Spreadsheet formula injection guard: never let an exported text cell start a formula
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  return /[",\r\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
};

export function tradesToCsv(trades) {
  const rows = [...trades]
    .sort((a, b) => a.date.localeCompare(b.date) || a.instrument.localeCompare(b.instrument))
    .map((t) => [t.date, t.type, t.instrument, t.group || 'A', t.qty, t.type === 'BUY' ? t.buyPrice : t.sellPrice, t.commission ?? '']);
  return [CSV_HEADER, ...rows].map((r) => r.map(escapeCell).join(',')).join('\r\n') + '\r\n';
}

// Minimal CSV reader that understands quoted cells
function splitCsv(text) {
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  const s = text.replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i += 1) {
    const c = s[i];
    if (quoted) {
      if (c === '"' && s[i + 1] === '"') { cell += '"'; i += 1; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
    else if (c !== '\r') cell += c;
  }
  if (cell !== '' || row.length) { row.push(cell); rows.push(row); }
  return rows;
}

const isRealDate = (value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
};

// Also accepts the broker / CDBL date style, e.g. 25-November-2026 or 25-Nov-2026
const toIsoDate = (value) => {
  const m = value.match(/^(\d{1,2})-([A-Za-z]{3,9})-(\d{4})$/);
  if (!m) return value;
  const names = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
  const month = names.findIndex((n) => n === m[2].toLowerCase() || n.slice(0, 3) === m[2].toLowerCase()) + 1;
  return month ? `${m[3]}-${String(month).padStart(2, '0')}-${m[1].padStart(2, '0')}` : value;
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Validates every row; invalid rows are reported with their line number and are never imported. */
export function parseTradesCsv(text, { commRate = 0.004 } = {}) {
  const rows = splitCsv(text);
  const errors = [];
  const trades = [];
  if (rows.length === 0) return { trades, errors: [{ line: 1, message: 'The file is empty.' }] };
  const header = rows[0].map((h) => h.trim().toLowerCase());
  const col = Object.fromEntries(CSV_HEADER.map((name) => [name, header.indexOf(name)]));
  const missing = ['date', 'type', 'symbol', 'qty', 'price'].filter((n) => col[n] < 0);
  if (missing.length) return { trades, errors: [{ line: 1, message: `Missing column(s): ${missing.join(', ')}. Use the CSV template.` }] };

  rows.slice(1).forEach((cells, index) => {
    const line = index + 2;
    if (cells.every((c) => !c.trim())) return;
    const get = (name) => (col[name] >= 0 ? (cells[col[name]] || '').trim() : '');
    const date = toIsoDate(get('date'));
    const type = get('type').toUpperCase();
    const symbol = get('symbol').toUpperCase().replace(/^'/, '');
    const group = (get('group') || 'A').toUpperCase();
    const qty = Number(get('qty').replace(/,/g, ''));
    const price = Number(get('price').replace(/,/g, ''));
    const commText = get('commission').replace(/,/g, '');
    const commission = commText === '' ? round2(qty * price * commRate) : Number(commText);

    const problems = [];
    if (!isRealDate(date)) problems.push('date must be YYYY-MM-DD');
    if (type !== 'BUY' && type !== 'SELL') problems.push('type must be BUY or SELL');
    if (!/^[A-Z0-9][A-Z0-9&._-]{0,19}$/.test(symbol)) problems.push('invalid symbol');
    if (!/^[A-Z]$/.test(group)) problems.push('group must be one letter');
    if (!Number.isInteger(qty) || qty <= 0) problems.push('qty must be a positive whole number');
    if (!Number.isFinite(price) || price <= 0) problems.push('price must be greater than 0');
    if (!Number.isFinite(commission) || commission < 0) problems.push('commission must be 0 or more');
    if (problems.length) {
      errors.push({ line, message: problems.join('; ') });
      return;
    }
    const gross = round2(qty * price);
    trades.push({
      id: `csv-${date}-${symbol}-${type}-${qty}-${price}`,
      date,
      type,
      instrument: symbol,
      group,
      qty,
      buyPrice: type === 'BUY' ? price : 0,
      sellPrice: type === 'SELL' ? price : 0,
      grossAmount: gross,
      commission,
      netTotal: round2(type === 'BUY' ? gross + commission : gross - commission),
      sourcePdf: 'CSV import',
      sourceDocId: 'csv-import'
    });
  });
  return { trades, errors };
}

const tradeKey = (t) => [t.date, t.type, t.instrument, Number(t.qty), Number(t.type === 'BUY' ? t.buyPrice : t.sellPrice)].join('|');

/**
 * Adds imported trades without duplicating trades that already exist (from a PDF or an earlier import).
 * Matching is by date, type, symbol, quantity and price; each existing trade can absorb one imported row.
 */
export function mergeImportedTrades(existing, imported) {
  const available = new Map();
  for (const t of existing) available.set(tradeKey(t), (available.get(tradeKey(t)) || 0) + 1);
  const ids = new Set(existing.map((t) => t.id));
  const merged = [...existing];
  let added = 0;
  let duplicates = 0;
  for (const t of imported) {
    const key = tradeKey(t);
    if (available.get(key) > 0) {
      available.set(key, available.get(key) - 1);
      duplicates += 1;
      continue;
    }
    let id = t.id;
    for (let n = 2; ids.has(id); n += 1) id = `${t.id}-${n}`;
    ids.add(id);
    merged.push({ ...t, id });
    added += 1;
  }
  merged.sort((a, b) => a.date.localeCompare(b.date));
  return { merged, added, duplicates };
}
