import { X, FileText } from 'lucide-react';
import { APP_MODE } from '../storage.js';
import { safeUrl } from '../utils/format';

export default function PdfSidePanel({ ctx }) {
  const { activePdfToDisplay, pdfsForSelectedDate, selectedDate, setSelectedPdfId, setShowLeftPdf, showLeftPdf } = ctx;
  return (
  showLeftPdf && (
            <aside className="w-full lg:col-span-5 bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden flex flex-col h-[50vh] sm:h-[60vh] lg:h-[calc(100vh-5.5rem)] lg:sticky lg:top-[4.75rem] z-20">
              {activePdfToDisplay ? (
                <>
                  <div className="px-3.5 sm:px-4 py-2.5 sm:py-3 bg-slate-100 border-b border-slate-200 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <span className="text-xs font-bold text-slate-800 block truncate">
                          {activePdfToDisplay.name}
                        </span>
                        <span className="text-[11px] text-blue-700 font-mono">
                          Date: {activePdfToDisplay.date} •{' '}
                          {activePdfToDisplay.docType === 'PORTFOLIO_STATEMENT'
                            ? 'Portfolio Statement'
                            : 'Trade Confirmation'}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowLeftPdf(false)}
                        className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-600 shrink-0"
                        title="Close PDF Viewer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
  
                    {pdfsForSelectedDate.length > 1 && (
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                        {pdfsForSelectedDate.map((pdfItem, idx) => {
                          const isCurrent = activePdfToDisplay.id === pdfItem.id;
                          return (
                            <button
                              key={pdfItem.id}
                              type="button"
                              onClick={() => setSelectedPdfId(pdfItem.id)}
                              className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold whitespace-nowrap flex items-center gap-1 transition-all ${isCurrent
                                ? 'bg-[#0B2B4C] text-white shadow-sm'
                                : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                                }`}
                            >
                              <FileText className="w-3 h-3 shrink-0" />
                              <span>
                                PDF #{idx + 1}:{' '}
                                {pdfItem.docType === 'PORTFOLIO_STATEMENT'
                                  ? 'Portfolio'
                                  : 'Trade Conf.'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
  
                  {APP_MODE === 'mobile' && (
                    <a
                      href={safeUrl(activePdfToDisplay.url)}
                      target="_blank"
                      rel="noreferrer"
                      className="mx-3 mb-2 text-center text-xs font-bold text-emerald-700 border border-emerald-200 bg-emerald-50 rounded-lg py-2"
                    >
                      PDF আলাদা ট্যাবে খুলুন
                    </a>
                  )}
                  <iframe
                    key={`${selectedDate}-${activePdfToDisplay.id}`}
                    src={safeUrl(activePdfToDisplay.url)}
                    title={`Trade PDF - ${activePdfToDisplay.name}`}
                    className="w-full flex-1 border-0 min-h-0"
                  />
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                  <FileText className="w-10 h-10 text-slate-300 mb-3" />
                  <p className="text-sm font-bold text-slate-700">
                    No PDF Uploaded for {selectedDate}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-xs">
                    এই তারিখের জন্য কোনো PDF আপলোড করা নেই। ক্যালেন্ডার থেকে সবুজ চিহ্নিত তারিখ বাছাই করুন অথবা নতুন PDF আপলোড করুন।
                  </p>
                </div>
              )}
            </aside>
          )
  );
}
