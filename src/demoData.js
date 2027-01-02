import { SECTOR_MAP } from './sectors.js';

// One year (2026) of deterministic demo data: Sunday-Thursday trades and a Portfolio Statement every Thursday.
// Cost basis is the weighted moving average, the same method the app uses.
// Bump the version whenever this data changes so existing browsers are re-seeded.
export const DEMO_DATA_VERSION = 'demo-v7';

export const DEMO_ACCOUNT = {
  uid: 'demo-tanvir-l84419',
  name: 'Tanvir Ahmed Chowdhury',
  clientCode: 'L84419',
  boId: '1201820045918231',
  brokerage: 'LankaBangla Securities Ltd.',
  email: 'tanvir@lankabangla.demo',
  password: 'password123',
  depositAmount: 500000
};

const COMM = 0.004;
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// symbol, group, starting price
const SHARES = [
  ['BRACBANK', 'A', 58], ['CITYBANK', 'A', 26], ['SQURPHARMA', 'A', 212], ['GP', 'A', 300], ['ROBI', 'A', 29],
  ['BSRMSTEEL', 'A', 92], ['DUTCHBANGL', 'A', 47], ['BSC', 'A', 112], ['LHB', 'A', 56], ['NAVANAPHAR', 'B', 44],
  ['TITASGAS', 'A', 24], ['SHARPIND', 'Z', 14], ['BDTHAIFOOD', 'B', 19], ['BXPHARMA', 'A', 118]
];

function buildDemo() {
  let seed = 20260101;
  const rand = () => ((seed = (seed * 48271) % 2147483647) / 2147483647);
  const prices = Object.fromEntries(SHARES.map(([s, , p]) => [s, p]));
  const groups = Object.fromEntries(SHARES.map(([s, g]) => [s, g]));
  const pool = {};
  const trades = [];
  const snapshots = {};
  let cash = DEMO_ACCOUNT.depositAmount;
  let realized = 0;

  const add = (date, type, sym, qty) => {
    const price = prices[sym];
    const gross = r2(qty * price);
    const commission = r2(gross * COMM);
    const p = (pool[sym] ||= { qty: 0, cost: 0 });
    if (type === 'BUY') {
      p.qty += qty;
      p.cost += gross + commission;
      cash -= gross + commission;
    } else {
      const removed = (p.cost / p.qty) * qty;
      realized += gross - commission - removed;
      p.qty -= qty;
      p.cost = p.qty ? p.cost - removed : 0;
      cash += gross - commission;
    }
    trades.push({
      id: `demo-${date}-${sym}-${type}-${trades.length}`,
      date, type, instrument: sym, group: groups[sym], qty,
      buyPrice: type === 'BUY' ? price : 0,
      sellPrice: type === 'SELL' ? price : 0,
      grossAmount: gross, commission,
      netTotal: r2(type === 'BUY' ? gross + commission : gross - commission),
      sourcePdf: 'Demo data'
    });
  };

  const snapshot = (date) => {
    const holdings = Object.entries(pool)
      .filter(([, p]) => p.qty > 0)
      .map(([sym, p]) => {
        const marketValue = r2(p.qty * prices[sym]);
        const totalCost = r2(p.cost);
        return {
          instrument: sym, group: groups[sym], qty: p.qty, salableQty: p.qty,
          avgCostWithComm: r2(p.cost / p.qty), totalCostWithComm: totalCost,
          marketPrice: prices[sym], marketValue, unrealizedGainLoss: r2(marketValue - totalCost)
        };
      });
    const cost = holdings.reduce((a, h) => a + h.totalCostWithComm, 0);
    const mv = holdings.reduce((a, h) => a + h.marketValue, 0);
    const sectorTotals = {};
    for (const h of holdings) {
      const s = SECTOR_MAP[h.instrument] || 'MISCELLANEOUS';
      sectorTotals[s] = (sectorTotals[s] || 0) + h.totalCostWithComm;
    }
    const cashDividends = holdings.slice(0, 3).map((h, i) => ({
      symbol: h.instrument, recordDate: date, paymentDate: `2027-0${i + 1}-20`, holding: h.qty, amount: r2(h.qty * (1.5 + i))
    }));
    snapshots[date] = {
      date, holdings,
      sectors: Object.entries(sectorTotals).sort((a, b) => b[1] - a[1])
        .map(([name, amount]) => ({ name, amount: r2(amount), pct: cost ? r2((amount / cost) * 100) : 0 })),
      cashDividends,
      cashDividendTotal: r2(cashDividends.reduce((a, d) => a + d.amount, 0)),
      totalDeposit: DEMO_ACCOUNT.depositAmount,
      ledgerBalance: r2(cash), availableBalance: r2(cash), purchasePower: r2(cash),
      statementRealized: r2(realized),
      statementUnrealized: r2(mv - cost),
      statementNetGain: r2(r2(realized) + r2(mv - cost)),
      statementTotalCost: r2(cost),
      statementTotalMarketValue: r2(mv)
    };
  };

  let day = 0;
  for (let t = Date.UTC(2026, 0, 1); t <= Date.UTC(2026, 11, 31); t += 86400000) {
    const d = new Date(t);
    const weekday = d.getUTCDay();
    if (weekday === 5 || weekday === 6) continue;
    const date = d.toISOString().slice(0, 10);
    day += 1;
    for (const [sym, , base] of SHARES) {
      const next = prices[sym] * (1 + (rand() - 0.5) * 0.04);
      prices[sym] = Math.round(Math.min(base * 1.4, Math.max(base * 0.7, next)) * 10) / 10;
    }
    if (day % 3 === 1) {
      const held = Object.keys(pool).filter((s) => pool[s].qty > 0);
      if (held.length > 3 && rand() < 0.4) {
        const sym = held[Math.floor(rand() * held.length)];
        const qty = rand() < 0.45 ? pool[sym].qty : Math.ceil(pool[sym].qty / 2);
        add(date, 'SELL', sym, qty);
      } else {
        const [sym] = SHARES[trades.length < SHARES.length ? trades.length : Math.floor(rand() * SHARES.length)];
        const qty = Math.max(1, Math.floor((10000 + rand() * 20000) / prices[sym]));
        if (cash > qty * prices[sym] * (1 + COMM)) add(date, 'BUY', sym, qty);
      }
    }
    if (weekday === 4) snapshot(date);
  }
  return { trades, snapshots, prices };
}

const demo = buildDemo();
export const INITIAL_DEMO_TRADES = demo.trades;
export const DEMO_STATEMENT_SNAPSHOTS = demo.snapshots;
export const DEMO_MARKET_PRICES = demo.prices;
