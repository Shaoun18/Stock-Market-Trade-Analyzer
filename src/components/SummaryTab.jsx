import { fmt } from '../utils/format';
import SummaryExportImport from './SummaryExportImport.jsx';

export default function SummaryTab({ ctx }) {
  const { commRateLabel, customEndDate, customStartDate, otherFees, setCustomEndDate, setCustomStartDate, setSummaryFilter, setSummaryTradeTypeFilter, summaryFilter, summaryShareBreakdown, summaryStats, summaryTradeTypeFilter, summaryTrades, transferStatus } = ctx;
  return (
  <section className="space-y-5">
                <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-bold text-slate-900 text-base">
                      Buying &amp; Selling Volume Summary
                    </h2>
                    <p className="text-xs text-slate-500">
                      Filter your buy &amp; sell history by Last 1 Month, Last 1 Year, Custom Date Range, or Sold Shares
                    </p>
                  </div>
  
                  <div className="flex flex-wrap items-center gap-2">
                    <SummaryExportImport ctx={ctx} />
                    {[
                      { id: '1M', label: 'Last 1 Month' },
                      { id: '1Y', label: 'Last 1 Year' },
                      { id: 'CUSTOM', label: 'Custom Date Range' }
                    ].map((btn) => (
                      <button
                        key={btn.id}
                        type="button"
                        onClick={() => setSummaryFilter(btn.id)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${summaryFilter === btn.id
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
  
                  {transferStatus && (
                    <p
                      role="status"
                      className={`w-full text-xs font-semibold rounded-xl border px-3 py-2 ${transferStatus.type === 'success'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                    >
                      {transferStatus.message}
                    </p>
                  )}

                  {summaryFilter === 'CUSTOM' && (
                    <div className="w-full pt-3 border-t border-slate-100 flex flex-wrap items-center gap-3">
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-600">From:</span>
                        <input
                          type="date"
                          value={customStartDate}
                          onChange={(e) => setCustomStartDate(e.target.value)}
                          className="px-3 py-1.5 border border-slate-200 rounded-lg"
                        />
                      </div>
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-semibold text-slate-600">To:</span>
                        <input
                          type="date"
                          value={customEndDate}
                          onChange={(e) => setCustomEndDate(e.target.value)}
                          className="px-3 py-1.5 border border-slate-200 rounded-lg"
                        />
                      </div>
                    </div>
                  )}
                </div>
  
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-blue-50/70 border border-blue-200 rounded-2xl p-5">
                    <p className="text-xs font-semibold text-blue-700">Total Shares Bought</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">
                      {summaryStats.boughtQty} Shares
                    </p>
                    <p className="text-xs text-blue-700 mt-1">
                      Buy Value: ৳{summaryStats.boughtValue.toFixed(2)}
                    </p>
                  </div>
  
                  <div className="bg-emerald-50/70 border border-emerald-200 rounded-2xl p-5">
                    <p className="text-xs font-semibold text-emerald-700">Total Shares Sold</p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">
                      {summaryStats.soldQty} Shares
                    </p>
                    <p className="text-xs text-emerald-700 mt-1">
                      Sell Value: ৳{summaryStats.soldValue.toFixed(2)}
                    </p>
                  </div>
  
                  <div className="bg-amber-50/70 border border-amber-200 rounded-2xl p-5">
                    <p className="text-xs font-semibold text-amber-800">
                      Total Commission ({commRateLabel}%)
                    </p>
                    <p className="text-2xl font-bold text-slate-900 mt-1">
                      ৳{summaryStats.totalComm.toFixed(2)}
                    </p>
                    <p className="text-xs text-amber-800 mt-1">
                      {summaryTrades.length} Total Orders
                    </p>
                    {otherFees > 0 && (
                      <p className="text-[11px] text-slate-500 mt-1">
                        Statement-এ কমিশনের বাইরে অন্যান্য চার্জ: ৳{fmt(otherFees)} (account-wide)
                      </p>
                    )}
                  </div>
                </div>
  
                {/* Detailed Share-by-Share Breakdown for Selected Time Range + Sold Share Filter Button */}
                <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5 flex-wrap">
                      <h3 className="font-bold text-slate-900 text-sm sm:text-base">
                        Share-Wise Buying &amp; Selling Breakdown (
                        {summaryFilter === '1M'
                          ? 'Last 1 Month'
                          : summaryFilter === '1Y'
                            ? 'Last 1 Year'
                            : 'Custom Range'}
                        )
                      </h3>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                        {summaryShareBreakdown.length} Shares
                      </span>
                    </div>
  
                    {/* Filter Buttons: All Shares | Bought Shares | Sold Shares */}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setSummaryTradeTypeFilter('ALL')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${summaryTradeTypeFilter === 'ALL'
                          ? 'bg-[#0B2B4C] text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                      >
                        All Shares
                      </button>
                      <button
                        type="button"
                        onClick={() => setSummaryTradeTypeFilter('BUY')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${summaryTradeTypeFilter === 'BUY'
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-blue-50 text-blue-700 hover:bg-blue-100'
                          }`}
                      >
                        Bought Shares
                      </button>
                      <button
                        type="button"
                        onClick={() => setSummaryTradeTypeFilter('SOLD')}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all ${summaryTradeTypeFilter === 'SOLD'
                          ? 'bg-purple-600 text-white shadow-sm'
                          : 'bg-purple-50 text-purple-700 hover:bg-purple-100'
                          }`}
                      >
                        Sold Shares
                      </button>
                    </div>
                  </div>
  
                  <div className="tbl-scroll">
                    <table className="w-full text-left border-collapse min-w-[820px]">
                      <thead>
                        <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                          <th className="py-3.5 px-4">Share Name</th>
                          <th className="py-3.5 px-3">Gr</th>
                          <th className="py-3.5 px-3 text-right">Bought Qty</th>
                          <th className="py-3.5 px-3 text-right">Avg Buy (+{commRateLabel}%)</th>
                          <th className="py-3.5 px-3">Buy Date(s)</th>
                          <th className="py-3.5 px-3 text-right">Sold Qty</th>
                          <th className="py-3.5 px-3 text-right">Sell Price</th>
                          <th className="py-3.5 px-3">Sold Date(s)</th>
                          <th className="py-3.5 px-3 text-right">Total Comm</th>
                          <th className="py-3.5 px-4 text-right">Sold Net Profit / Loss</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-sm">
                        {summaryShareBreakdown.length === 0 ? (
                          <tr>
                            <td colSpan={10} className="py-12 text-center text-slate-400 text-sm">
                              নির্বাচিত সময়সীমায় কোনো {summaryTradeTypeFilter === 'SOLD' ? 'বিক্রিত (Sold)' : ''} শেয়ার পাওয়া যায়নি।
                            </td>
                          </tr>
                        ) : (
                          summaryShareBreakdown.map((item) => (
                            <tr key={item.instrument} className="hover:bg-slate-50">
                              <td className="py-3.5 px-4 font-bold text-slate-900">
                                {item.instrument}
                              </td>
                              <td className="py-3.5 px-3 text-slate-600">{item.group}</td>
                              <td className="py-3.5 px-3 text-right font-mono font-semibold text-blue-700">
                                {item.boughtQty > 0 ? item.boughtQty : '—'}
                              </td>
                              <td className="py-3.5 px-3 text-right font-semibold text-blue-700">
                                {item.rangeAvgBuyPrice > 0
                                  ? `৳${item.rangeAvgBuyPrice.toFixed(2)}`
                                  : '—'}
                              </td>
                              <td className="py-3.5 px-3 text-xs font-mono text-slate-600">
                                {item.buyDates.length > 0 ? item.buyDates.join(', ') : '—'}
                              </td>
                              <td className="py-3.5 px-3 text-right font-mono font-semibold text-purple-700">
                                {item.soldQty > 0 ? item.soldQty : '—'}
                              </td>
                              <td className="py-3.5 px-3 text-right font-semibold text-slate-800">
                                {item.soldQty > 0 ? `৳${item.avgSellPrice.toFixed(2)}` : '—'}
                              </td>
                              <td className="py-3.5 px-3 text-xs font-mono text-purple-700">
                                {item.sellDates.length > 0 ? item.sellDates.join(', ') : 'Not Sold'}
                              </td>
                              <td className="py-3.5 px-3 text-right text-slate-600">
                                ৳{item.totalComm.toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                {item.soldQty > 0 ? (
                                  <span
                                    className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold ${item.realizedNetProfit >= 0
                                      ? 'bg-emerald-100 text-emerald-800'
                                      : 'bg-rose-100 text-rose-800'
                                      }`}
                                  >
                                    {item.realizedNetProfit >= 0
                                      ? `+৳${item.realizedNetProfit.toFixed(2)}`
                                      : `-৳${Math.abs(item.realizedNetProfit).toFixed(2)}`}
                                  </span>
                                ) : (
                                  <span className="text-xs text-slate-400">Holding</span>
                                )}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
  );
}
