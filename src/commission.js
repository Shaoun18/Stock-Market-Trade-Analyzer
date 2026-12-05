// Automatic brokerage commission detection.
// Every brokerage charges its own rate (for example 0.25%, 0.30% or 0.40%), so the rate is
// inferred from the commission amounts printed on the user's own Trade Confirmation PDFs.

export const DEFAULT_COMMISSION_RATE = 0.004;

// Candidate rates: every 0.05% from 0.05% to 1.00%, plus 0.375%
const CANDIDATES = [
  ...Array.from({ length: 20 }, (_, i) => Number(((i + 1) * 0.0005).toFixed(5))),
  0.00375
];

const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

/**
 * Picks the candidate rate that reproduces the printed commissions best:
 * most exact matches (after paisa rounding) first, then the smallest total error,
 * then the rate closest to the default.
 */
export function detectCommissionRate(trades = []) {
  const samples = trades
    .map((t) => ({
      gross: Number(t.grossAmount) || Number(t.qty) * Number(t.type === 'BUY' ? t.buyPrice : t.sellPrice) || 0,
      comm: Number(t.commission) || 0
    }))
    .filter((s) => s.gross > 0 && s.comm > 0);

  if (samples.length === 0) return DEFAULT_COMMISSION_RATE;

  let best = null;
  for (const rate of CANDIDATES) {
    let matches = 0;
    let err = 0;
    for (const s of samples) {
      const diff = Math.abs(round2(s.gross * rate) - s.comm);
      if (diff < 0.005) matches += 1;
      err += diff;
    }
    const closeness = Math.abs(rate - DEFAULT_COMMISSION_RATE);
    if (
      !best ||
      matches > best.matches ||
      (matches === best.matches && err < best.err - 1e-9) ||
      (matches === best.matches && Math.abs(err - best.err) <= 1e-9 && closeness < best.closeness)
    ) {
      best = { rate, matches, err, closeness };
    }
  }
  return best.rate;
}

// Human-friendly percentage text, e.g. 0.004 -> "0.4"
export const formatRatePct = (rate) => String(Number((rate * 100).toFixed(3)));
