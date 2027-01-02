import { useState } from 'react';
import { getSummaryRange, buildSummaryReport } from '../utils/summaryReport.js';
import { tradesToCsv, parseTradesCsv, mergeImportedTrades, CSV_TEMPLATE } from '../utils/tradeCsv.js';

const MAX_CSV_BYTES = 2 * 1024 * 1024;

function downloadText(text, fileName) {
  // The BOM makes spreadsheet programs read the file as UTF-8
  const url = URL.createObjectURL(new Blob([`\uFEFF${text}`], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

// Export (PDF report, CSV) and import (CSV) for the Buying & Selling Summary
export function useImportExport(ctx) {
  const {
    commRate, commRateLabel, currentUser, customEndDate, customStartDate, importedHashes, marketPrices, pdfsByDate,
    setTrades, statementSnapshots, summaryAnchorDate, summaryFilter, summaryShareBreakdown, summaryStats,
    summaryTradeTypeFilter, summaryTrades, syncWorkspaceToCloud, trades
  } = ctx;

  const [transferStatus, setTransferStatus] = useState(null);
  const [isExporting, setIsExporting] = useState(false);

  const buildReport = () =>
    buildSummaryReport({
      account: currentUser,
      range: getSummaryRange({
        filter: summaryFilter,
        anchorDate: summaryAnchorDate,
        customStart: customStartDate,
        customEnd: customEndDate,
        trades: summaryTrades
      }),
      tradeTypeFilter: summaryTradeTypeFilter,
      allTrades: trades,
      stats: summaryStats,
      rows: summaryShareBreakdown,
      commRateLabel
    });

  // The PDF always reflects the range and filter currently selected on screen
  const handleExportSummaryPdf = async () => {
    setIsExporting(true);
    setTransferStatus(null);
    try {
      const model = buildReport();
      const { renderSummaryReportPdf } = await import('../utils/pdfTemplates.js');
      const doc = await renderSummaryReportPdf(model);
      doc.save(`${model.fileName}.pdf`);
      setTransferStatus({ type: 'success', message: `PDF report downloaded (${model.period}).` });
    } catch (err) {
      console.error('PDF export failed:', err);
      setTransferStatus({ type: 'error', message: 'The PDF could not be created. Please try again.' });
    } finally {
      setIsExporting(false);
    }
  };

  const handleExportSummaryCsv = () => {
    const wanted = summaryTradeTypeFilter === 'BUY' ? 'BUY' : summaryTradeTypeFilter === 'SOLD' ? 'SELL' : null;
    const list = wanted ? summaryTrades.filter((t) => t.type === wanted) : summaryTrades;
    if (list.length === 0) {
      setTransferStatus({ type: 'error', message: 'There are no trades in this range to export.' });
      return;
    }
    downloadText(tradesToCsv(list), `${buildReport().fileName}.csv`);
    setTransferStatus({ type: 'success', message: `${list.length} trade(s) exported to CSV.` });
  };

  const handleDownloadCsvTemplate = () => downloadText(CSV_TEMPLATE, 'DSE-trade-import-template.csv');

  const handleImportTradesCsv = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setTransferStatus(null);
    if (file.size > MAX_CSV_BYTES) {
      setTransferStatus({ type: 'error', message: 'The CSV file is larger than 2 MB.' });
      return;
    }
    const { trades: parsed, errors } = parseTradesCsv(await file.text(), { commRate });
    const problemText = errors.slice(0, 3).map((e) => `line ${e.line}: ${e.message}`).join(' | ');
    const { merged, added, duplicates } = mergeImportedTrades(trades, parsed);

    if (added === 0) {
      setTransferStatus({
        type: errors.length ? 'error' : 'success',
        message: errors.length
          ? `Nothing was imported. ${errors.length} invalid row(s): ${problemText}`
          : `Nothing new to import: ${duplicates} trade(s) are already stored.`
      });
      return;
    }
    const held = {};
    const oversold = new Set();
    for (const t of [...merged].sort((a, b) => a.date.localeCompare(b.date) || a.type.localeCompare(b.type))) {
      held[t.instrument] = (held[t.instrument] || 0) + (t.type === 'BUY' ? 1 : -1) * Number(t.qty);
      if (held[t.instrument] < 0) oversold.add(t.instrument);
    }
    const question =
      `Import ${added} new trade(s)?` +
      (oversold.size ? `\nWarning: more shares sold than bought in the stored history for ${[...oversold].join(', ')}.` : '') +
      (duplicates ? `\n${duplicates} trade(s) already stored will be skipped.` : '') +
      (errors.length ? `\n${errors.length} invalid row(s) will be ignored (${problemText}).` : '');
    if (!window.confirm(question)) return;

    setTrades(merged);
    await syncWorkspaceToCloud(currentUser.uid, currentUser, merged, marketPrices, importedHashes, pdfsByDate, statementSnapshots);
    setTransferStatus({
      type: 'success',
      message: `Imported ${added} trade(s)${duplicates ? `, skipped ${duplicates} duplicate(s)` : ''}${errors.length ? `, ignored ${errors.length} invalid row(s)` : ''}.`
    });
  };

  return { transferStatus, isExporting, handleExportSummaryPdf, handleExportSummaryCsv, handleDownloadCsvTemplate, handleImportTradesCsv };
}
