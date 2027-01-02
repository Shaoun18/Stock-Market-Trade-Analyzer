import { isAfterSnapshot } from './snapshotRules.js';
// Pure portfolio calculation functions (no React state): easy to unit test

export function computeFullShareHoldings({ asOfPrices, asOfTrades, commRate, latestStatementSnapshot, searchQuery }) {
    const map = {};
    const chronological = [...asOfTrades].sort((a, b) => a.date.localeCompare(b.date));
    // Trades dated after the statement are added on top of it, so new buys/sells are never lost
    const snapDate = latestStatementSnapshot?.date || null;
    // Cost basis of shares that were bought before the first trade note (known only from the statement)
    const statementHolding = {};
    for (const h of latestStatementSnapshot?.holdings || []) statementHolding[h.instrument.toUpperCase()] = h;

    for (const tr of chronological) {
      const sym = tr.instrument.toUpperCase();
      if (!map[sym]) {
        map[sym] = {
          instrument: sym,
          group: tr.group || 'A',
          totalBoughtQty: 0,
          totalSoldQty: 0,
          remainingQty: 0,
          totalBuyGross: 0,
          totalBuyCost: 0,
          totalSellGross: 0,
          totalSellNetProceeds: 0,
          buyCommission: 0,
          sellCommission: 0,
          totalCommission: 0,
          latestMarketPrice: asOfPrices[sym] || tr.buyPrice || tr.sellPrice,
          buyDates: [],
          sellDates: [],
          realizedProfit: 0,
          historyPoints: [],
          pool: { qty: 0, cost: 0 },
          sales: [],
          postBuyQty: 0,
          postBuyCost: 0,
          postSellQty: 0
        };
      }

      const item = map[sym];
      item.group = tr.group || item.group;
      const qty = Number(tr.qty);
      const isPostSnapshot = Boolean(snapDate && isAfterSnapshot(tr, latestStatementSnapshot));

      if (tr.type === 'BUY') {
        const buyRate = Number(tr.buyPrice);
        const gross = qty * buyRate;
        const comm =
          Number(tr.commission) > 0
            ? Number(tr.commission)
            : Number((gross * commRate).toFixed(2));
        item.buyCommission += comm;
        item.totalCommission += comm;
        item.totalBoughtQty += qty;
        item.remainingQty += qty;
        item.totalBuyGross += gross;
        item.totalBuyCost += gross + comm;
        item.pool.qty += qty;
        item.pool.cost += gross + comm;
        if (isPostSnapshot) {
          item.postBuyQty += qty;
          item.postBuyCost += gross + comm;
          // Average-cost pool that starts from the statement's holding and follows the later trades
          if (!item.costPool && statementHolding[sym]) {
            item.costPool = { qty: statementHolding[sym].qty, cost: statementHolding[sym].totalCostWithComm };
          }
          if (item.costPool) {
            item.costPool.qty += qty;
            item.costPool.cost += gross + comm;
          }
        }
        item.latestMarketPrice = asOfPrices[sym] || buyRate;
        if (!item.buyDates.includes(tr.date)) {
          item.buyDates.push(tr.date);
        }
        item.historyPoints.push({ date: tr.date, price: buyRate, type: 'BUY' });
      } else if (tr.type === 'SELL') {
        const sellRate = Number(tr.sellPrice);
        const gross = qty * sellRate;
        const comm =
          Number(tr.commission) > 0
            ? Number(tr.commission)
            : Number((gross * commRate).toFixed(2));
        item.sellCommission += comm;
        item.totalCommission += comm;

        if (isPostSnapshot && !item.costPool && statementHolding[sym]) {
          item.costPool = { qty: statementHolding[sym].qty, cost: statementHolding[sym].totalCostWithComm };
        }
        let avgBuyCostPerShareWithComm;
        if (isPostSnapshot && item.costPool && item.costPool.qty > 0) {
          // Shares held at the statement date: the statement's own cost (blended with later buys)
          avgBuyCostPerShareWithComm = item.costPool.cost / item.costPool.qty;
        } else if (item.pool.qty > 0) {
          // Weighted moving average of the shares held at the time of this sale
          avgBuyCostPerShareWithComm = item.pool.cost / item.pool.qty;
        } else if (item.totalBoughtQty > 0) {
          avgBuyCostPerShareWithComm = item.totalBuyCost / item.totalBoughtQty;
        } else if (statementHolding[sym]) {
          avgBuyCostPerShareWithComm = statementHolding[sym].avgCostWithComm;
        } else {
          avgBuyCostPerShareWithComm = Number(tr.buyPrice || sellRate) * (1 + commRate);
        }
        const sellNetProceeds = gross - comm;
        const costOfSoldSharesWithComm = qty * avgBuyCostPerShareWithComm;
        if (isPostSnapshot && item.costPool) {
          item.costPool.qty -= qty;
          item.costPool.cost -= costOfSoldSharesWithComm;
        }

        const fromPool = Math.min(qty, item.pool.qty);
        if (fromPool > 0) {
          item.pool.cost -= (item.pool.cost / item.pool.qty) * fromPool;
          item.pool.qty -= fromPool;
        }
        item.sales.push({ id: tr.id, qty, cost: costOfSoldSharesWithComm, realized: sellNetProceeds - costOfSoldSharesWithComm });
        if (isPostSnapshot) item.postSellQty += qty;
        item.totalSoldQty += qty;
        item.remainingQty = Math.max(0, item.remainingQty - qty);
        item.totalSellGross += gross;
        item.totalSellNetProceeds += sellNetProceeds;
        item.realizedProfit += sellNetProceeds - costOfSoldSharesWithComm;
        item.latestMarketPrice =
          item.remainingQty === 0 ? sellRate : asOfPrices[sym] || sellRate;

        if (!item.sellDates.includes(tr.date)) {
          item.sellDates.push(tr.date);
        }
        item.historyPoints.push({ date: tr.date, price: sellRate, type: 'SELL' });
      }
    }

    // Reconcile with the LATEST Portfolio Statement snapshot
    if (latestStatementSnapshot && Array.isArray(latestStatementSnapshot.holdings)) {
      const snapshotSymbols = new Set(
        latestStatementSnapshot.holdings.map((h) => h.instrument.toUpperCase())
      );

      for (const h of latestStatementSnapshot.holdings) {
        const sym = h.instrument.toUpperCase();
        if (!map[sym]) {
          const inferredBuyComm = Number(
            ((h.totalCostWithComm / (1 + commRate)) * commRate).toFixed(2)
          );
          map[sym] = {
            instrument: sym,
            group: h.group || 'A',
            totalBoughtQty: h.qty,
            totalSoldQty: 0,
            remainingQty: h.qty,
            totalBuyGross: Number((h.totalCostWithComm - inferredBuyComm).toFixed(2)),
            totalBuyCost: h.totalCostWithComm,
            totalSellGross: 0,
            totalSellNetProceeds: 0,
            buyCommission: inferredBuyComm,
            sellCommission: 0,
            totalCommission: inferredBuyComm,
            latestMarketPrice: h.marketPrice,
            buyDates: [latestStatementSnapshot.date],
            sellDates: [],
            realizedProfit: 0,
            historyPoints: [
              { date: latestStatementSnapshot.date, price: h.avgCostWithComm, type: 'BUY' }
            ]
          };
        } else {
          const it = map[sym];
          it.group = h.group || it.group;
          const remaining = Math.max(0, h.qty + it.postBuyQty - it.postSellQty);
          it.remainingQty = remaining;
          if (it.postBuyQty === 0 && it.postSellQty === 0) {
            it.latestMarketPrice = h.marketPrice;
            it.statementAvgCost = h.avgCostWithComm;
            it.statementActiveCost = h.totalCostWithComm;
            it.statementMarketValue = h.marketValue;
            it.statementUnrealized = h.unrealizedGainLoss;
          } else {
            // The statement is older than some trades: combine the statement with the newer trades
            const activeCost = remaining > 0 && it.costPool ? Math.max(0, it.costPool.cost) : 0;
            it.latestMarketPrice = asOfPrices[sym] || h.marketPrice;
            it.statementAvgCost = remaining > 0 ? activeCost / remaining : h.avgCostWithComm;
            it.statementActiveCost = activeCost;
            it.statementMarketValue = remaining * it.latestMarketPrice;
            it.statementUnrealized = it.statementMarketValue - activeCost;
          }
        }
      }

      // If a share was completely sold out before the latest portfolio statement, ensure remainingQty = 0
      for (const [sym, item] of Object.entries(map)) {
        if (!snapshotSymbols.has(sym) && item.totalSoldQty > 0 && item.totalSoldQty >= item.totalBoughtQty) {
          item.remainingQty = 0;
        }
      }
    }

    return Object.values(map)
      .map((item) => {
        const avgBuyPrice =
          item.statementAvgCost !== undefined
            ? item.statementAvgCost
            : item.pool?.qty > 0
              ? item.pool.cost / item.pool.qty
              : item.totalBoughtQty > 0
                ? item.totalBuyCost / item.totalBoughtQty
                : 0;

        const avgSellPrice =
          item.totalSoldQty > 0 ? item.totalSellGross / item.totalSoldQty : 0;

        const activeCost =
          item.statementActiveCost !== undefined
            ? item.statementActiveCost
            : item.remainingQty * avgBuyPrice;

        const activeMarketValue =
          item.statementMarketValue !== undefined
            ? item.statementMarketValue
            : item.remainingQty * item.latestMarketPrice;

        const unrealizedProfit =
          item.statementUnrealized !== undefined
            ? item.statementUnrealized
            : item.remainingQty > 0
              ? activeMarketValue - activeCost
              : 0;

        const totalNetProfit = Number((item.realizedProfit + unrealizedProfit).toFixed(2));
        const costDenominator = activeCost > 0 ? activeCost : item.totalBuyCost;
        const profitPct =
          costDenominator > 0 ? (totalNetProfit / costDenominator) * 100 : 0;

        let status = 'ACTIVE';
        if (item.remainingQty === 0 && item.totalSoldQty > 0) {
          status = 'SOLD OUT';
        } else if (item.totalSoldQty > 0 && item.remainingQty > 0) {
          status = 'PARTIAL SOLD';
        }

        return {
          ...item,
          avgBuyPrice,
          avgSellPrice,
          activeCost,
          activeMarketValue,
          buyCommission: Number(item.buyCommission.toFixed(2)),
          sellCommission: Number(item.sellCommission.toFixed(2)),
          totalCommission: Number(item.totalCommission.toFixed(2)),
          realizedProfit: Number(item.realizedProfit.toFixed(2)),
          unrealizedProfit: Number(unrealizedProfit.toFixed(2)),
          totalNetProfit,
          profitPct,
          status
        };
      })
      .filter((row) =>
        row.instrument.toLowerCase().includes(searchQuery.trim().toLowerCase())
      );
  }

export function computePortfolioSummary({ fullShareHoldings, hasPostSnapshotTrades, latestStatementSnapshot, searchQuery }) {
    let sumCost = 0;
    let sumMarketValue = 0;
    let computedRealized = 0;
    let computedUnrealized = 0;

    for (const row of fullShareHoldings) {
      sumCost += row.activeCost;
      sumMarketValue += row.activeMarketValue;
      computedRealized += row.realizedProfit;
      computedUnrealized += row.unrealizedProfit;
    }

    // Official statement values are the source of truth. When the statement in effect has no later trades and no
    // search filter is active, the cost and market value printed in the PDF are shown exactly as stored.
    // Otherwise the values are calculated from the rows and clearly labelled as such.
    let totalActiveCost = sumCost;
    let totalActiveMarketValue = sumMarketValue;
    let source = 'calculated';
    const snap = latestStatementSnapshot;
    if (snap && !searchQuery.trim() && !hasPostSnapshotTrades) {
      if (snap.statementTotalCost > 0 && snap.statementTotalMarketValue != null) {
        totalActiveCost = snap.statementTotalCost;
        totalActiveMarketValue = snap.statementTotalMarketValue;
        source = 'statement';
      } else if (snap.statementUnrealized !== null && snap.statementUnrealized !== undefined) {
        // Older stored statements: derive the cost from the official market value and unrealized gain
        totalActiveMarketValue = sumMarketValue;
        totalActiveCost = sumMarketValue - snap.statementUnrealized;
        source = 'statement';
      }
    }
    // Warn when the rows we could read do not add up to the official totals (a row may be missing)
    const rowsMismatch =
      source === 'statement' &&
      (Math.abs(totalActiveCost - sumCost) > 0.5 || Math.abs(totalActiveMarketValue - sumMarketValue) > 0.5);

    const totalNetProfit =
      latestStatementSnapshot &&
        latestStatementSnapshot.statementNetGain !== null &&
        latestStatementSnapshot.statementNetGain !== undefined &&
        !searchQuery.trim() &&
        !hasPostSnapshotTrades
        ? latestStatementSnapshot.statementNetGain
        : Number((computedRealized + computedUnrealized).toFixed(2));

    const netPct = totalActiveCost > 0 ? (totalNetProfit / totalActiveCost) * 100 : 0;
    return {
      totalActiveCost: Number(totalActiveCost.toFixed(2)),
      totalActiveMarketValue: Number(totalActiveMarketValue.toFixed(2)),
      totalNetProfit,
      netPct,
      source,
      statementDate: source === 'statement' ? snap.date : null,
      rowsMismatch,
      rowsCostSum: Number(sumCost.toFixed(2)),
      rowsMarketValueSum: Number(sumMarketValue.toFixed(2)),
      reconciled: source === 'statement' && (totalActiveCost !== sumCost || totalActiveMarketValue !== sumMarketValue)
    };
  }

// Buying cost of a fully sold share (the same figure the table row shows)
export const soldCost = (r) => (r.totalBuyCost > 0 ? r.totalBuyCost : Math.max(0, r.totalSellNetProceeds - r.realizedProfit));

// Sector chips for the selected status: ALL / ACTIVE weigh by money still invested, SOLD by the cost of what was sold
export function computeSectorStats({ rows, statusFilter, sectorOf }) {
  const groups = {};
  for (const r of rows) {
    const active = r.remainingQty > 0;
    if ((statusFilter === 'ACTIVE' && !active) || (statusFilter === 'SOLD' && active)) continue;
    const name = sectorOf(r.instrument);
    const g = (groups[name] ||= { name, count: 0, amount: 0 });
    g.count += 1;
    g.amount += statusFilter === 'SOLD' ? soldCost(r) : active ? r.activeCost : 0;
  }
  const total = Object.values(groups).reduce((a, g) => a + g.amount, 0);
  return Object.values(groups)
    .map((g) => ({ ...g, pct: total > 0 ? (g.amount / total) * 100 : 0 }))
    .sort((a, b) => b.amount - a.amount || b.count - a.count);
}

export function computeHoldingsFooter({ latestStatementSnapshot, portfolioSummary, sectorFilter, statusFilter, visibleHoldings }) {
    const activeRows = visibleHoldings.filter((r) => r.remainingQty > 0);
    const sumInvested = activeRows.reduce((a, r) => a + r.activeCost, 0);
    const sumValue = activeRows.reduce((a, r) => a + r.activeMarketValue, 0);
    const sumNet = visibleHoldings.reduce((a, r) => a + r.totalNetProfit, 0);
    const commission = visibleHoldings.reduce((a, r) => a + r.totalCommission, 0);

    // Sold view: what the sold shares cost and what was received for them
    if (statusFilter === 'SOLD') {
      return {
        invested: visibleHoldings.reduce((a, r) => a + soldCost(r), 0),
        value: visibleHoldings.reduce((a, r) => a + r.totalSellNetProceeds, 0),
        commission,
        net: sumNet
      };
    }

    // Use the statement's own totals whenever the visible rows are exactly the whole portfolio (or all current holdings)
    if (sectorFilter === 'ALL' && statusFilter === 'ALL') {
      return {
        invested: portfolioSummary.totalActiveCost,
        value: portfolioSummary.totalActiveMarketValue,
        commission,
        net: portfolioSummary.totalNetProfit
      };
    }
    if (sectorFilter === 'ALL' && statusFilter === 'ACTIVE' && portfolioSummary.reconciled && latestStatementSnapshot) {
      const realizedActive = activeRows.reduce((a, r) => a + r.realizedProfit, 0);
      return {
        invested: portfolioSummary.totalActiveCost,
        value: portfolioSummary.totalActiveMarketValue,
        commission,
        net: Number(((latestStatementSnapshot.statementUnrealized ?? sumNet) + realizedActive).toFixed(2))
      };
    }
    return { invested: sumInvested, value: sumValue, commission, net: sumNet };
  }

export function computeSummaryShareBreakdown({ commRate, fullShareHoldings, summaryTradeTypeFilter, summaryTrades, salesById = {} }) {
    const holdingLookup = {};
    for (const h of fullShareHoldings) {
      holdingLookup[h.instrument] = h;
    }

    const map = {};
    const sortedRangeTrades = [...summaryTrades].sort((a, b) => a.date.localeCompare(b.date));

    for (const tr of sortedRangeTrades) {
      const sym = tr.instrument.toUpperCase();
      if (!map[sym]) {
        const master = holdingLookup[sym];
        map[sym] = {
          instrument: sym,
          group: tr.group || master?.group || 'A',
          boughtQty: 0,
          boughtGross: 0,
          buyComm: 0,
          soldQty: 0,
          soldGross: 0,
          sellComm: 0,
          buyDates: [],
          sellDates: [],
          soldCost: 0,
          realized: 0,
          overallAvgBuyPrice: master ? master.avgBuyPrice : 0,
          latestMarketPrice: master ? master.latestMarketPrice : tr.sellPrice || tr.buyPrice
        };
      }

      const entry = map[sym];
      const qty = Number(tr.qty);

      if (tr.type === 'BUY') {
        const rate = Number(tr.buyPrice);
        const gross = qty * rate;
        const comm = Number(tr.commission) > 0 ? Number(tr.commission) : gross * commRate;
        entry.boughtQty += qty;
        entry.boughtGross += gross;
        entry.buyComm += comm;
        if (!entry.buyDates.includes(tr.date)) entry.buyDates.push(tr.date);
      } else if (tr.type === 'SELL') {
        const rate = Number(tr.sellPrice);
        const gross = qty * rate;
        const comm = Number(tr.commission) > 0 ? Number(tr.commission) : gross * commRate;
        entry.soldQty += qty;
        entry.soldGross += gross;
        entry.sellComm += comm;
        const sale = salesById[tr.id];
        const cost = sale ? sale.cost : qty * (map[sym].overallAvgBuyPrice || 0);
        entry.soldCost += cost;
        entry.realized += sale ? sale.realized : gross - comm - cost;
        if (!entry.sellDates.includes(tr.date)) entry.sellDates.push(tr.date);
      }
    }

    return Object.values(map)
      .map((item) => {
        const rangeAvgBuyPrice =
          item.boughtQty > 0
            ? (item.boughtGross + item.buyComm) / item.boughtQty
            : item.soldQty > 0
              ? item.soldCost / item.soldQty
              : item.overallAvgBuyPrice;

        const avgSellPrice =
          item.soldQty > 0 ? item.soldGross / item.soldQty : 0;

        const realizedNetProfit = item.soldQty > 0 ? Number(item.realized.toFixed(2)) : 0;

        return {
          ...item,
          rangeAvgBuyPrice: Number(rangeAvgBuyPrice.toFixed(2)),
          avgSellPrice: Number(avgSellPrice.toFixed(2)),
          buyComm: Number(item.buyComm.toFixed(2)),
          sellComm: Number(item.sellComm.toFixed(2)),
          totalComm: Number((item.buyComm + item.sellComm).toFixed(2)),
          realizedNetProfit
        };
      })
      .filter((item) => {
        if (summaryTradeTypeFilter === 'SOLD') return item.soldQty > 0;
        if (summaryTradeTypeFilter === 'BUY') return item.boughtQty > 0;
        return true;
      });
  }
