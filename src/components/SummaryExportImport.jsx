import { useEffect, useRef, useState } from 'react';
import { Download, Upload } from 'lucide-react';

const itemClass = 'block w-full text-left px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100';
const buttonClass =
  'flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-all bg-white text-slate-700 border-slate-200 hover:bg-slate-100 disabled:opacity-60';
const menuClass = 'absolute left-0 top-full mt-1 z-30 w-52 rounded-xl border border-slate-200 bg-white py-1 shadow-xl';

// "Export" and "Import" buttons of the Buying & Selling Summary
export default function SummaryExportImport({ ctx }) {
  const { isExporting, handleExportSummaryPdf, handleExportSummaryCsv, handleDownloadCsvTemplate, handleImportTradesCsv } = ctx;
  const [open, setOpen] = useState(null); // 'export' | 'import' | null
  const rootRef = useRef(null);
  const fileRef = useRef(null);

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => {
      if (rootRef.current && !rootRef.current.contains(e.target)) setOpen(null);
    };
    const onKey = (e) => e.key === 'Escape' && setOpen(null);
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', close);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const run = (action) => () => {
    setOpen(null);
    action();
  };

  return (
    <div ref={rootRef} className="flex items-center gap-2">
      <div className="relative">
        <button type="button" className={buttonClass} disabled={isExporting} aria-haspopup="menu" aria-expanded={open === 'export'} onClick={() => setOpen(open === 'export' ? null : 'export')}>
          <Download className="w-3.5 h-3.5" />
          {isExporting ? 'Preparing…' : 'Export'}
        </button>
        {open === 'export' && (
          <div role="menu" className={menuClass}>
            <button type="button" role="menuitem" className={itemClass} onClick={run(handleExportSummaryPdf)}>PDF report (this range)</button>
            <button type="button" role="menuitem" className={itemClass} onClick={run(handleExportSummaryCsv)}>CSV trades (this range)</button>
          </div>
        )}
      </div>

      <div className="relative">
        <button type="button" className={buttonClass} aria-haspopup="menu" aria-expanded={open === 'import'} onClick={() => setOpen(open === 'import' ? null : 'import')}>
          <Upload className="w-3.5 h-3.5" />
          Import
        </button>
        {open === 'import' && (
          <div role="menu" className={menuClass}>
            <button type="button" role="menuitem" className={itemClass} onClick={run(handleDownloadCsvTemplate)}>Download CSV template</button>
            <button type="button" role="menuitem" className={itemClass} onClick={run(() => fileRef.current?.click())}>Import trades from CSV</button>
          </div>
        )}
        <input ref={fileRef} type="file" accept=".csv,text/csv" className="hidden" data-testid="csv-import" onChange={handleImportTradesCsv} />
      </div>
    </div>
  );
}
