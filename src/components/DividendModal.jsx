import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { fmt } from '../utils/format';

// Lists every cash dividend receivable stored from the latest Portfolio Statement.
// Rendered in a portal so no sticky/blurred parent can clip or mis-position it.
export default function DividendModal({ ctx }) {
  const { isDividendModalOpen, setIsDividendModalOpen, dividendInfo, latestStatementSnapshot } = ctx;

  useEffect(() => {
    if (!isDividendModalOpen) return undefined;
    const onKey = (e) => e.key === 'Escape' && setIsDividendModalOpen(false);
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [isDividendModalOpen, setIsDividendModalOpen]);

  if (!isDividendModalOpen) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-3"
      onClick={() => setIsDividendModalOpen(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="dividend-modal-title"
        className="w-full max-w-xl max-h-[85vh] overflow-hidden rounded-2xl bg-white shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div>
            <h2 id="dividend-modal-title" className="text-base font-bold text-slate-900">
              Cash Dividend Receivable
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {dividendInfo.items.length} share{dividendInfo.items.length === 1 ? '' : 's'}
              {latestStatementSnapshot ? ` · from the statement dated ${latestStatementSnapshot.date}` : ''}
            </p>
          </div>
          <button
            type="button"
            autoFocus
            onClick={() => setIsDividendModalOpen(false)}
            aria-label="Close"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-slate-50 text-[11px] uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-2.5">Share</th>
                <th className="px-3 py-2.5 text-right">Holding</th>
                <th className="px-3 py-2.5">Record date</th>
                <th className="px-3 py-2.5">Payment date</th>
                <th className="px-5 py-2.5 text-right">Cash entitled</th>
              </tr>
            </thead>
            <tbody>
              {dividendInfo.items.map((d) => (
                <tr key={`${d.symbol}-${d.paymentDate}`} className="border-t border-slate-100">
                  <td className="px-5 py-2.5 font-semibold text-slate-800">{d.symbol}</td>
                  <td className="px-3 py-2.5 text-right text-slate-600">{d.holding ?? '-'}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{d.recordDate || '-'}</td>
                  <td className="px-3 py-2.5 font-mono text-xs text-slate-600">{d.paymentDate || '-'}</td>
                  <td className="px-5 py-2.5 text-right font-semibold text-violet-700">৳{fmt(d.amount)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold text-slate-800">
                <td className="px-5 py-3" colSpan={4}>
                  Total
                </td>
                <td className="px-5 py-3 text-right text-violet-700">৳{fmt(dividendInfo.total)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>,
    document.body
  );
}
