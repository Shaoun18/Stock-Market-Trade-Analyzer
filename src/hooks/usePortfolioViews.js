import { computeDailyPnl, countPnlDays } from '../utils/dailyPnl.js';
import { classifyActivity, summarizeMonth } from '../utils/tradingCalendar.js';
import { useMemo } from 'react';

export function usePortfolioViews(ctx) {
  const { calendarMonth, calendarPnlMode, currentUser, marketPrices, pdfsByDate, selectedDate, selectedPdfId, statementSnapshots, trades } = ctx;

  const markedTradeDates = useMemo(() => {
      const set = new Set();
      trades.forEach((t) => {
        if (t.date) set.add(t.date);
      });
      Object.keys(pdfsByDate).forEach((k) => {
        if (Array.isArray(pdfsByDate[k]) && pdfsByDate[k].length > 0) set.add(k);
      });
      Object.keys(statementSnapshots).forEach((k) => {
        if (k) set.add(k);
      });
      return Array.from(set).sort();
    }, [trades, pdfsByDate, statementSnapshots]);

  const pdfsForSelectedDate = useMemo(() => {
      if (selectedDate && Array.isArray(pdfsByDate[selectedDate]) && pdfsByDate[selectedDate].length > 0) {
        return pdfsByDate[selectedDate];
      }
      return [];
    }, [selectedDate, pdfsByDate]);

  const allUploadedPdfs = useMemo(() => {
      return Object.entries(pdfsByDate)
        .sort(([dA], [dB]) => dB.localeCompare(dA))
        .flatMap(([, list]) => (Array.isArray(list) ? list : []));
    }, [pdfsByDate]);

  // Strictly bind the PDF viewer to the currently selected date.
  const activePdfToDisplay = useMemo(() => {
      if (pdfsForSelectedDate.length === 0) return null;
      const matched = pdfsForSelectedDate.find((p) => p.id === selectedPdfId);
      return matched || pdfsForSelectedDate[pdfsForSelectedDate.length - 1];
    }, [pdfsForSelectedDate, selectedPdfId]);

  const hasAnyUploadedPdf = allUploadedPdfs.length > 0;

  // The KPI cards and the Full Share table follow the selected date ("as-of" view).
  // The snapshot in effect is the newest Portfolio Statement dated on or before the selected date.
  const asOfDate = selectedDate || '9999-12-31';

  const snapshotDates = useMemo(() => Object.keys(statementSnapshots).sort(), [statementSnapshots]);

  const latestStatementSnapshot = useMemo(() => {
      const eligible = snapshotDates.filter((d) => d <= asOfDate);
      if (eligible.length === 0) return null;
      return statementSnapshots[eligible[eligible.length - 1]];
    }, [snapshotDates, statementSnapshots, asOfDate]);

  const asOfTrades = useMemo(() => trades.filter((t) => t.date <= asOfDate), [trades, asOfDate]);

  // Market prices: current prices for the latest date, otherwise the prices printed on that day's statement
  const asOfPrices = useMemo(() => {
      const newest = snapshotDates[snapshotDates.length - 1];
      if (!latestStatementSnapshot || !newest || latestStatementSnapshot.date === newest) return marketPrices;
      return Object.fromEntries(latestStatementSnapshot.holdings.map((h) => [h.instrument, h.marketPrice]));
    }, [snapshotDates, latestStatementSnapshot, marketPrices]);

  const latestDataDate = useMemo(() => {
      const all = [...trades.map((t) => t.date), ...snapshotDates];
      return all.length ? all.sort()[all.length - 1] : '';
    }, [trades, snapshotDates]);

  const effectiveDepositAmount = useMemo(() => {
      if (latestStatementSnapshot && latestStatementSnapshot.totalDeposit > 0) {
        return latestStatementSnapshot.totalDeposit;
      }
      return Number(currentUser?.depositAmount || 0);
    }, [latestStatementSnapshot, currentUser]);

  // Activity per date: a trade, a portfolio upload, both, or nothing (a portfolio upload is not a trade)
  const calendarActivity = useMemo(
    () => classifyActivity({ trades, statementSnapshots, pdfsByDate }),
    [trades, statementSnapshots, pdfsByDate]
  );
  const calendarMonthStats = useMemo(
    () =>
      summarizeMonth({
        year: calendarMonth.getFullYear(),
        month: calendarMonth.getMonth(),
        activity: calendarActivity,
        today: new Date()
      }),
    [calendarMonth, calendarActivity]
  );

  // Profit / loss per statement day for the calendar markers
  const calendarPnl = useMemo(() => computeDailyPnl(statementSnapshots), [statementSnapshots]);
  const calendarPnlCounts = useMemo(
    () => countPnlDays(calendarPnl, calendarMonth.getFullYear(), calendarMonth.getMonth(), calendarPnlMode),
    [calendarPnl, calendarMonth, calendarPnlMode]
  );

  return { calendarPnl, calendarPnlCounts, calendarActivity, calendarMonthStats, markedTradeDates, pdfsForSelectedDate, allUploadedPdfs, activePdfToDisplay, hasAnyUploadedPdf, asOfDate, snapshotDates, latestStatementSnapshot, asOfTrades, asOfPrices, latestDataDate, effectiveDepositAmount };
}
