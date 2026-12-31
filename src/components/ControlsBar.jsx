import { fmt } from '../utils/format';
import { isTradingWeekday } from '../utils/tradingCalendar.js';
import { pnlSign } from '../utils/dailyPnl.js';
import { Calendar, ChevronLeft, ChevronRight, Search, Upload, FileText, Info, AlertCircle, CheckCircle2, X } from 'lucide-react';

export default function ControlsBar({ ctx }) {
  const { activePdfToDisplay, calendarActivity, calendarDays, calendarMonth, calendarMonthStats, calendarPnl, calendarPnlCounts, calendarPnlMode, calendarPopoverRef, fileInputRef, handlePdfUpload, handleSelectTradeDate, isCalendarOpen, isUploading, markedTradeDates, pdfsByDate, pdfsForSelectedDate, searchQuery, selectedDate, setCalendarMonth, setCalendarPnlMode, setIsCalendarOpen, setSearchQuery, setSelectedPdfId, setShowLeftPdf, setUploadStatus, showLeftPdf, uploadStatus } = ctx;
  return (
  <section className="relative z-40 bg-white p-3 sm:p-4 rounded-2xl border border-slate-200 shadow-sm space-y-2.5 sm:space-y-3">
                <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-2.5 sm:gap-3">
                  <div className="relative w-full lg:w-auto" ref={calendarPopoverRef}>
                    <button
                      type="button"
                      onClick={() => setIsCalendarOpen((prev) => !prev)}
                      className="w-full lg:w-auto flex items-center gap-2.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl px-3.5 py-2 text-left transition-colors"
                    >
                      <Calendar className="w-4 h-4 text-[#0B2B4C] shrink-0" />
                      <div className="flex flex-col min-w-0">
                        <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-500 truncate">
                          Custom Date Select (Marked Trade Dates)
                        </span>
                        <span className="text-sm font-semibold text-slate-900 font-mono truncate">
                          {selectedDate || 'Select Trade Date'}
                        </span>
                      </div>
                    </button>
  
                    {isCalendarOpen && (
                      <div className="absolute left-0 top-full mt-2 w-72 sm:w-80 max-h-[80vh] overflow-y-auto bg-white rounded-2xl border border-slate-200 shadow-2xl p-4 z-50">
                        <div className="flex items-center justify-between mb-3">
                          <button
                            type="button"
                            onClick={() =>
                              setCalendarMonth(
                                new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() - 1, 1)
                              )
                            }
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                          >
                            <ChevronLeft className="w-4 h-4" />
                          </button>
                          <span className="text-xs font-bold text-slate-800">
                            {calendarMonth.toLocaleString('en-US', { month: 'long', year: 'numeric' })}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setCalendarMonth(
                                new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 1)
                              )
                            }
                            className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                          >
                            <ChevronRight className="w-4 h-4" />
                          </button>
                        </div>
  
                        <div className="grid grid-cols-7 gap-1 text-center text-[10px] font-bold text-slate-400 mb-1">
                          {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((d) => (
                            <div key={d}>{d}</div>
                          ))}
                        </div>
  
                        <div className="grid grid-cols-7 gap-1 text-center">
                          {calendarDays.map((cell, idx) => {
                            if (!cell) return <div key={`empty-${idx}`} />;
                            const act = calendarActivity[cell.dateStr] || {};
                            const isMarked = Boolean(act.trade || act.portfolio);
                            const isOffDay = !isTradingWeekday(cell.dateStr);
                            const pdfCount = Array.isArray(pdfsByDate[cell.dateStr])
                              ? pdfsByDate[cell.dateStr].length
                              : 0;
                            const isSelected = selectedDate === cell.dateStr;
                            const pnl = calendarPnl[cell.dateStr];
                            const sign = pnlSign(pnl, calendarPnlMode);
                            const signed = (n) => `${n >= 0 ? '+' : '-'}৳${fmt(Math.abs(n))}`;
                            const pnlText = pnl
                              ? ` | Net gain/loss ${signed(pnl.total)}${pnl.change !== null ? ` (${signed(pnl.change)} vs ${pnl.previousDate})` : ''}`
                              : '';
                            const activityText =
                              act.trade && act.portfolio
                                ? 'Traded + portfolio uploaded'
                                : act.trade
                                  ? 'Traded'
                                  : act.portfolio
                                    ? 'Portfolio uploaded (no trade)'
                                    : isOffDay
                                      ? 'Weekly holiday (Friday/Saturday)'
                                      : 'No activity';

                            return (
                              <button
                                key={cell.dateStr}
                                type="button"
                                onClick={() => handleSelectTradeDate(cell.dateStr)}
                                title={`${cell.dateStr}: ${activityText}${pdfCount > 0 ? ` (${pdfCount} PDF stored)` : ''}${act.review ? ' - a PDF needs review' : ''}${pnlText}`}
                                aria-label={`${cell.dateStr}${sign ? `, ${sign} day` : ''}`}
                                className={`relative h-9 rounded-lg text-xs font-semibold flex flex-col items-center justify-center transition-all ${isSelected
                                  ? 'bg-[#0B2B4C] text-white shadow-sm'
                                  : act.trade
                                    ? 'bg-emerald-100 text-emerald-900 border border-emerald-300 hover:bg-emerald-200'
                                    : act.portfolio
                                      ? 'bg-sky-100 text-sky-900 border border-sky-300 hover:bg-sky-200'
                                      : isOffDay
                                        ? 'text-slate-300 hover:bg-slate-100'
                                        : 'text-slate-600 hover:bg-slate-100'
                                  } ${act.review && !isSelected ? 'ring-1 ring-amber-400' : ''}`}
                              >
                                <span>{cell.day}</span>
                                {sign && (
                                  <span
                                    data-pnl={sign}
                                    className={`absolute top-0 right-0.5 text-[11px] leading-none ${sign === 'profit'
                                      ? isSelected ? 'text-green-300' : 'text-green-600'
                                      : isSelected ? 'text-red-300' : 'text-red-600'
                                      }`}
                                  >
                                    {sign === 'profit' ? '▲' : '▼'}
                                  </span>
                                )}
                                {isMarked && (
                                  <span className="flex gap-0.5 mt-0.5">
                                    {act.trade && (
                                      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-amber-400' : 'bg-emerald-600'}`} />
                                    )}
                                    {act.portfolio && (
                                      <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? 'bg-sky-300' : 'bg-sky-600'}`} />
                                    )}
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
  
                        <div className="mt-3 pt-2.5 border-t border-slate-100 space-y-1.5 text-[11px] text-slate-500">
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-emerald-600 inline-block" />
                              Trade
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full bg-sky-600 inline-block" />
                              Portfolio upload
                            </span>
                            <span className="flex items-center gap-1.5">
                              <span className="w-2.5 h-2.5 rounded-full border border-slate-300 inline-block" />
                              No activity
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-1.5">
                            <span className="flex items-center gap-2">
                              <span className="font-bold text-green-600">▲ Profit {calendarPnlCounts.profit}</span>
                              <span className="font-bold text-red-600">▼ Loss {calendarPnlCounts.loss}</span>
                            </span>
                            <span className="flex rounded-lg border border-slate-200 p-0.5" role="group" aria-label="Profit and loss marking">
                              {[['TOTAL', 'Total'], ['DAILY', 'Daily change']].map(([mode, label]) => (
                                <button
                                  key={mode}
                                  type="button"
                                  aria-pressed={calendarPnlMode === mode}
                                  onClick={() => setCalendarPnlMode(mode)}
                                  title={mode === 'TOTAL'
                                    ? "Colour by the total net gain/loss printed on that day's statement"
                                    : 'Colour by the change since the previous statement'}
                                  className={`px-2 py-0.5 rounded-md text-[10px] font-semibold ${calendarPnlMode === mode ? 'bg-[#0B2B4C] text-white' : 'text-slate-500'}`}
                                >
                                  {label}
                                </button>
                              ))}
                            </span>
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5">
                            <span title="Friday and Saturday are non-trading days (DSE and CSE)">
                              {calendarMonthStats.tradingDays} trading days (Sun-Thu)
                            </span>
                            <span>
                              {calendarMonthStats.tradeDays + calendarMonthStats.bothDays} traded ·{' '}
                              {calendarMonthStats.portfolioOnlyDays + calendarMonthStats.bothDays} portfolio ·{' '}
                              {calendarMonthStats.noActivityDays} none
                            </span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
  
                  <div className="relative flex-1 min-w-0">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search company symbol (e.g., BRACBANK, CITYBANK, SHARPIND)..."
                      className="w-full pl-10 pr-4 py-2.5 sm:py-3 bg-slate-50 border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-[#0B2B4C] focus:bg-white"
                    />
                  </div>
  
                  <div className="flex flex-col items-stretch lg:items-end shrink-0">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="application/pdf"
                      multiple
                      onChange={handlePdfUpload}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={isUploading}
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full lg:w-auto px-4 sm:px-5 py-2.5 sm:py-3 bg-[#0B2B4C] hover:bg-[#082038] disabled:opacity-60 text-white text-sm font-semibold rounded-xl shadow-sm flex items-center justify-center gap-2 transition-all"
                    >
                      <Upload className="w-4 h-4 text-amber-400" />
                      <span>{isUploading ? 'Validating PDF...' : 'Upload Trade PDF'}</span>
                    </button>
                  </div>
                </div>
  
                {pdfsForSelectedDate.length > 0 && (
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 pt-0.5">
                    <span className="text-[11px] font-semibold text-slate-500">
                      Stored PDFs ({selectedDate}):
                    </span>
                    {pdfsForSelectedDate.map((pdfItem, idx) => (
                      <button
                        key={pdfItem.id}
                        type="button"
                        onClick={() => {
                          setSelectedPdfId(pdfItem.id);
                          setShowLeftPdf(true);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 border transition-colors ${activePdfToDisplay?.id === pdfItem.id && showLeftPdf
                          ? 'bg-[#0B2B4C] text-white border-[#0B2B4C]'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                      >
                        <FileText className="w-3.5 h-3.5 text-amber-500" />
                        <span className="truncate max-w-[180px] sm:max-w-none">
                          #{idx + 1} {pdfItem.name}
                        </span>
                        {pdfItem.status === 'NEEDS_REVIEW' && (
                          <span
                            title={pdfItem.reviewReason || 'This PDF could not be read automatically'}
                            className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-800"
                          >
                            Needs review
                          </span>
                        )}
                      </button>
                    ))}
                  </div>
                )}
  
                <div className="flex items-start sm:items-center gap-2 text-[11px] sm:text-xs text-amber-800 bg-amber-50 border border-amber-200/80 rounded-xl px-3 py-2">
                  <Info className="w-4 h-4 text-amber-600 shrink-0 mt-0.5 sm:mt-0" />
                  <span>
                    <strong>নির্দেশনা:</strong> শুধুমাত্র ব্রোকারেজ হাউজের{' '}
                    <strong>Trade Confirmation</strong> অথবা <strong>Portfolio Statement PDF</strong>{' '}
                    আপলোড করুন। একাধিক PDF আপলোড করলে সব ডাটা সংরক্ষিত থাকবে এবং ড্যাশবোর্ডে সর্বশেষ তারিখের PDF ডাটা অটোমেটিক দেখাবে।
                  </span>
                </div>
  
                {uploadStatus && (
                  <div
                    className={`p-3 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 transition-opacity duration-300 ${uploadStatus.type === 'error'
                      ? 'bg-rose-50 border-rose-200 text-rose-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                      }`}
                  >
                    <div className="flex items-center gap-2">
                      {uploadStatus.type === 'error' ? (
                        <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      )}
                      <span>{uploadStatus.message}</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => setUploadStatus(null)}
                      className="text-slate-500 hover:text-slate-800"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                )}
              </section>
  );
}
