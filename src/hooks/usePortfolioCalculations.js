import { isAfterSnapshot } from '../utils/snapshotRules.js';
import { useMemo } from 'react';
import { buildSectorMap, OTHER_SECTOR } from '../sectors.js';
import { computeFullShareHoldings, computePortfolioSummary, computeHoldingsFooter } from '../utils/portfolioCalc.js';

export function usePortfolioCalculations(ctx) {
  const { asOfPrices, asOfTrades, commRate, latestStatementSnapshot, searchQuery, sectorFilter, statusFilter } = ctx;

  // Exact per-share calculation including both the buying and the selling commission
  const fullShareHoldings = useMemo(() => computeFullShareHoldings({ asOfPrices, asOfTrades, commRate, latestStatementSnapshot, searchQuery }), [asOfTrades, asOfPrices, latestStatementSnapshot, searchQuery]);

  // Whether any trade exists after the statement date
  const hasPostSnapshotTrades = useMemo(() => {
      if (!latestStatementSnapshot) return false;
      return asOfTrades.some((t) => isAfterSnapshot(t, latestStatementSnapshot));
    }, [asOfTrades, latestStatementSnapshot]);

  // Top KPI cards strictly bound to the latest PDF statement & chronological asOfTrades
  const portfolioSummary = useMemo(() => computePortfolioSummary({ fullShareHoldings, hasPostSnapshotTrades, latestStatementSnapshot, searchQuery }), [fullShareHoldings, latestStatementSnapshot, searchQuery, hasPostSnapshotTrades]);

  // Account Balance (Cash): statement ledger balance + cash effect of trades after the statement
  const cashBalanceInfo = useMemo(() => {
      if (!latestStatementSnapshot || typeof latestStatementSnapshot.ledgerBalance !== 'number') return null;
      let amount = latestStatementSnapshot.ledgerBalance;
      let adjusted = false;
      for (const t of asOfTrades) {
        if (isAfterSnapshot(t, latestStatementSnapshot)) {
          const gross = Number(t.qty) * Number(t.type === 'BUY' ? t.buyPrice : t.sellPrice);
          const comm = Number(t.commission) > 0 ? Number(t.commission) : gross * commRate;
          amount += t.type === 'BUY' ? -(gross + comm) : gross - comm;
          adjusted = true;
        }
      }
      return {
        amount: Number(amount.toFixed(2)),
        asOf: latestStatementSnapshot.date,
        adjusted,
        purchasePower:
          typeof latestStatementSnapshot.purchasePower === 'number' && !adjusted
            ? latestStatementSnapshot.purchasePower
            : null
      };
    }, [latestStatementSnapshot, asOfTrades]);

  // Current (holding) vs Sold-out shares
  const shareStatusGroups = useMemo(() => {
      const active = fullShareHoldings.filter((r) => r.remainingQty > 0);
      const soldOut = fullShareHoldings.filter((r) => r.remainingQty === 0);
      return { active, soldOut };
    }, [fullShareHoldings]);

  // Sector: built-in dictionary plus matching against the statement's sector table
  const sectorMap = useMemo(
      () => buildSectorMap(latestStatementSnapshot?.holdings || [], latestStatementSnapshot?.sectors || []),
      [latestStatementSnapshot]
    );

  const sectorOf = (sym) =>
      sectorMap[sym] || buildSectorMap([{ instrument: sym, totalCostWithComm: 0 }], [])[sym] || OTHER_SECTOR;

  const sectorStats = useMemo(() => {
      const groups = {};
      for (const r of fullShareHoldings) {
        const sec = sectorOf(r.instrument);
        const g = (groups[sec] ||= { name: sec, count: 0, activeCount: 0, invested: 0 });
        g.count += 1;
        if (r.remainingQty > 0) {
          g.activeCount += 1;
          g.invested += r.activeCost;
        }
      }
      const totalInv = Object.values(groups).reduce((a, g) => a + g.invested, 0);
      return Object.values(groups)
        .map((g) => ({ ...g, pct: totalInv > 0 ? (g.invested / totalInv) * 100 : 0 }))
        .sort((a, b) => b.invested - a.invested);
    }, [fullShareHoldings, sectorMap]);

  const visibleHoldings = useMemo(() => {
      let rows = fullShareHoldings;
      if (statusFilter === 'ACTIVE') rows = shareStatusGroups.active;
      if (statusFilter === 'SOLD') rows = shareStatusGroups.soldOut;
      if (sectorFilter !== 'ALL') rows = rows.filter((r) => sectorOf(r.instrument) === sectorFilter);
      return rows;
    }, [statusFilter, sectorFilter, shareStatusGroups, fullShareHoldings, sectorMap]);

  const dividendInfo = useMemo(() => {
      const items = latestStatementSnapshot?.cashDividends || [];
      const total =
        latestStatementSnapshot?.cashDividendTotal ?? items.reduce((a, d) => a + Number(d.amount || 0), 0);
      return { items, total };
    }, [latestStatementSnapshot]);

  // Other charges deducted outside trade commission = (Net Deposit + Net Gain) - Equity
  const otherFees = useMemo(() => {
      const snap = latestStatementSnapshot;
      if (!snap || snap.statementEquity == null || snap.netDepositWithdraw == null || snap.statementNetGain == null)
        return 0;
      const v = Number((snap.netDepositWithdraw + snap.statementNetGain - snap.statementEquity).toFixed(2));
      return v > 0.5 ? v : 0;
    }, [latestStatementSnapshot]);

  const holdingsFooter = useMemo(() => computeHoldingsFooter({ latestStatementSnapshot, portfolioSummary, sectorFilter, statusFilter, visibleHoldings }), [visibleHoldings, statusFilter, sectorFilter, portfolioSummary, latestStatementSnapshot]);

  return { fullShareHoldings, hasPostSnapshotTrades, portfolioSummary, cashBalanceInfo, shareStatusGroups, sectorMap, sectorOf, sectorStats, visibleHoldings, dividendInfo, otherFees, holdingsFooter };
}
