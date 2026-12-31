// Profit / loss per statement day, used by the calendar markers.
// Only official Portfolio Statement figures are used: a day without a statement has no marker.

const netGainOf = (s) => {
  if (!s) return null;
  if (typeof s.statementNetGain === 'number') return s.statementNetGain;
  if (typeof s.statementUnrealized === 'number') return s.statementUnrealized + (Number(s.statementRealized) || 0);
  return null;
};

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/** date -> { total, change, previousDate }. "change" compares with the previous statement day. */
export function computeDailyPnl(statementSnapshots = {}) {
  const out = {};
  let prev = null;
  for (const date of Object.keys(statementSnapshots).sort()) {
    const total = netGainOf(statementSnapshots[date]);
    if (total === null) continue;
    out[date] = { total: round2(total), change: prev ? round2(total - prev.total) : null, previousDate: prev?.date || null };
    prev = { date, total };
  }
  return out;
}

/** 'profit' | 'loss' | null for one day, depending on the marking mode ('TOTAL' or 'DAILY'). */
export function pnlSign(entry, mode) {
  if (!entry) return null;
  const value = mode === 'DAILY' ? entry.change : entry.total;
  if (value === null || Math.abs(value) < 0.005) return null;
  return value > 0 ? 'profit' : 'loss';
}

export function countPnlDays(dailyPnl, year, monthIndex, mode) {
  const prefix = `${year}-${String(monthIndex + 1).padStart(2, '0')}-`;
  const counts = { profit: 0, loss: 0 };
  for (const [date, entry] of Object.entries(dailyPnl)) {
    if (!date.startsWith(prefix)) continue;
    const sign = pnlSign(entry, mode);
    if (sign) counts[sign] += 1;
  }
  return counts;
}
