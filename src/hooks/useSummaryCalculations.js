import { useMemo } from 'react';
import { computeSummaryShareBreakdown, computeFullShareHoldings } from '../utils/portfolioCalc.js';

export function useSummaryCalculations(ctx) {
  const { calendarMonth, commRate, customEndDate, customStartDate, fullShareHoldings, markedTradeDates, marketPrices, statementSnapshots, pdfsByDate, portfolioSummary, searchQuery, selectedChartSymbol, selectedDate, setActiveTab, setIsCalendarOpen, setSelectedDate, setSelectedPdfId, summaryFilter, summaryTradeTypeFilter, trades } = ctx;

  const perDayTrades = useMemo(() => {
      return trades.filter((tr) => {
        const matchesDate = selectedDate ? tr.date === selectedDate : true;
        const matchesSearch = tr.instrument
          .toLowerCase()
          .includes(searchQuery.trim().toLowerCase());
        return matchesDate && matchesSearch;
      });
    }, [trades, selectedDate, searchQuery]);

  // Anchor reference date to the latest trade/statement date (or today) so 1M / 1Y filters accurately match uploaded PDFs
  const summaryAnchorDate = useMemo(() => {
      if (markedTradeDates.length > 0) {
        return new Date(markedTradeDates[markedTradeDates.length - 1]);
      }
      return new Date();
    }, [markedTradeDates]);

  const summaryTrades = useMemo(() => {
      return trades.filter((tr) => {
        const matchesSearch = tr.instrument
          .toLowerCase()
          .includes(searchQuery.trim().toLowerCase());
        if (!matchesSearch) return false;

        if (summaryFilter === 'CUSTOM') {
          if (customStartDate && tr.date < customStartDate) return false;
          if (customEndDate && tr.date > customEndDate) return false;
          return true;
        }

        const tradeDateObj = new Date(tr.date);
        const diffDays = (summaryAnchorDate - tradeDateObj) / (1000 * 60 * 60 * 24);
        if (summaryFilter === '1M') return diffDays >= 0 && diffDays <= 31;
        if (summaryFilter === '1Y') return diffDays >= 0 && diffDays <= 366;
        return true;
      });
    }, [trades, searchQuery, summaryFilter, customStartDate, customEndDate, summaryAnchorDate]);

  // Realized profit of every sale, from the complete history (independent of the selected date and search)
  const salesById = useMemo(() => {
    const newest = Object.keys(statementSnapshots).sort().pop();
    const rows = computeFullShareHoldings({ asOfPrices: marketPrices, asOfTrades: trades, commRate, latestStatementSnapshot: newest ? statementSnapshots[newest] : null, searchQuery: '' });
    return Object.fromEntries(rows.flatMap((r) => r.sales || []).map((s) => [s.id, s]));
  }, [trades, marketPrices, statementSnapshots, commRate]);

  // Share-wise summary inside the selected range (1M, 1Y, or Custom) + Sold Share button filter
  const summaryShareBreakdown = useMemo(() => computeSummaryShareBreakdown({ commRate, fullShareHoldings, summaryTradeTypeFilter, summaryTrades, salesById }), [summaryTrades, fullShareHoldings, summaryTradeTypeFilter, salesById]);

  const summaryStats = useMemo(() => {
      const buys = summaryTrades.filter((t) => t.type === 'BUY');
      const sells = summaryTrades.filter((t) => t.type === 'SELL');

      const boughtQty = buys.reduce((sum, t) => sum + Number(t.qty), 0);
      const boughtValue = buys.reduce((sum, t) => sum + Number(t.qty) * Number(t.buyPrice), 0);
      const soldQty = sells.reduce((sum, t) => sum + Number(t.qty), 0);
      const soldValue = sells.reduce((sum, t) => sum + Number(t.qty) * Number(t.sellPrice), 0);
      const totalComm = summaryTrades.reduce((sum, t) => {
        const gross = Number(t.qty) * Number(t.type === 'BUY' ? t.buyPrice : t.sellPrice);
        const c = Number(t.commission) > 0 ? Number(t.commission) : gross * commRate;
        return sum + c;
      }, 0);

      return { buys, sells, boughtQty, boughtValue, soldQty, soldValue, totalComm };
    }, [summaryTrades]);

  const activeShareForGraph = useMemo(() => {
      if (!selectedChartSymbol) return null;
      return fullShareHoldings.find((s) => s.instrument === selectedChartSymbol) || null;
    }, [selectedChartSymbol, fullShareHoldings]);

  const calendarDays = useMemo(() => {
      const year = calendarMonth.getFullYear();
      const month = calendarMonth.getMonth();
      const firstDayIdx = new Date(year, month, 1).getDay();
      const daysInMonth = new Date(year, month + 1, 0).getDate();

      const cells = [];
      for (let i = 0; i < firstDayIdx; i++) cells.push(null);
      for (let d = 1; d <= daysInMonth; d++) {
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
        cells.push({ day: d, dateStr });
      }
      return cells;
    }, [calendarMonth]);

  const handleSelectTradeDate = (dateStr) => {
      setSelectedDate(dateStr);
      setActiveTab('perday');
      setIsCalendarOpen(false);
      const datePdfs = pdfsByDate[dateStr];
      if (Array.isArray(datePdfs) && datePdfs.length > 0) {
        setSelectedPdfId(datePdfs[datePdfs.length - 1].id);
      } else {
        setSelectedPdfId('');
      }
    };

  const isMarketGain = portfolioSummary.totalActiveMarketValue >= portfolioSummary.totalActiveCost;

  return { salesById, perDayTrades, summaryAnchorDate, summaryTrades, summaryShareBreakdown, summaryStats, activeShareForGraph, calendarDays, handleSelectTradeDate, isMarketGain };
}
