import { lazy } from 'react';
import { FileText } from 'lucide-react';
import { fmt } from '../utils/format';
import { soldCost } from '../utils/portfolioCalc.js';
import { Suspense } from 'react';

// Loaded on demand to keep the first page load small
const ShareDetailGraph = lazy(() => import('../ShareDetailGraph'));

export default function FullShareTab({ ctx }) {
  const { activeShareForGraph, commRateLabel, fullShareHoldings, handleSelectTradeDate, holdingsFooter, latestDataDate, sectorFilter, sectorOf, sectorStats, selectedChartSymbol, selectedDate, setSectorFilter, setSelectedChartSymbol, setStatusFilter, shareStatusGroups, statusFilter, visibleHoldings } = ctx;
  const inSector = (rows) => (sectorFilter === 'ALL' ? rows : rows.filter((r) => sectorOf(r.instrument) === sectorFilter));
  return (
  <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <FileText className="w-5 h-5 text-amber-500 shrink-0" />
                    <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                      Full Share Information (All Bought, Active &amp; Sold Shares)
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                      {fullShareHoldings.length} Companies
                    </span>
                  {selectedDate && latestDataDate && selectedDate < latestDataDate && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 text-[11px] font-semibold">
                      Historical view: as of {selectedDate}
                    </span>
                  )}
                  </div>
                  <p className="text-xs text-slate-500">
                    Buy + Sell {commRateLabel}% কমিশন সমন্বয়কৃত লাভ-লস এবং Details Graph দেখতে শেয়ারে ক্লিক করুন
                  </p>
                </div>
  
                {/* Current vs Sold-out shares */}
                <div className="px-4 sm:px-6 py-3 border-b border-slate-100 bg-slate-50/60 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    {[
                      { key: 'ALL', label: `All Shares (${fullShareHoldings.length})` },
                      { key: 'ACTIVE', label: `Current Shares (${shareStatusGroups.active.length})` },
                      { key: 'SOLD', label: `Sold Out (${shareStatusGroups.soldOut.length})` }
                    ].map((chip) => (
                      <button
                        key={chip.key}
                        type="button"
                        onClick={() => setStatusFilter(chip.key)}
                        className={`px-3 py-1.5 rounded-full text-xs font-bold border transition-colors ${statusFilter === chip.key
                          ? 'bg-[#0B2B4C] text-white border-[#0B2B4C]'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
                    <span className="text-[11px] font-bold text-slate-600 shrink-0">Sector:</span>
                    {[{ name: 'ALL', label: 'All Sectors' }, ...sectorStats.map((g) => ({
                      name: g.name,
                      label: `${g.name} (${g.count}) • ${g.pct.toFixed(1)}%`
                    }))].map((chip) => (
                      <button
                        key={chip.name}
                        type="button"
                        onClick={() => setSectorFilter(chip.name)}
                        className={`shrink-0 px-2.5 py-1 rounded-full text-[11px] font-semibold border transition-colors ${sectorFilter === chip.name
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                          }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-2 text-[11px]">
                    {statusFilter !== 'SOLD' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-sky-700">Current:</span>
                      {inSector(shareStatusGroups.active).length === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        inSector(shareStatusGroups.active).map((r) => (
                          <button
                            key={r.instrument}
                            type="button"
                            onClick={() => setSelectedChartSymbol(r.instrument)}
                            className="px-2 py-0.5 rounded bg-sky-100 text-sky-800 font-semibold hover:bg-sky-200"
                          >
                            {r.instrument}
                          </button>
                        ))
                      )}
                    </div>
                    )}
                    {statusFilter !== 'ACTIVE' && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-bold text-purple-700">Sold Out:</span>
                      {inSector(shareStatusGroups.soldOut).length === 0 ? (
                        <span className="text-slate-400">—</span>
                      ) : (
                        inSector(shareStatusGroups.soldOut).map((r) => (
                          <button
                            key={r.instrument}
                            type="button"
                            onClick={() => setSelectedChartSymbol(r.instrument)}
                            className="px-2 py-0.5 rounded bg-purple-100 text-purple-800 font-semibold hover:bg-purple-200"
                          >
                            {r.instrument}
                          </button>
                        ))
                      )}
                    </div>
                    )}
                  </div>
                </div>
  
                <div className="tbl-scroll">
                  <table className="w-full text-left border-collapse min-w-[1180px]">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        <th className="py-3.5 px-4">Company &amp; Status</th>
                        <th className="py-3.5 px-3">Gr</th>
                        <th className="py-3.5 px-3 text-right">Bought / Sold / Bal</th>
                        <th className="py-3.5 px-3">Buy Date(s)</th>
                        <th className="py-3.5 px-3">Sell Date(s)</th>
                        <th className="py-3.5 px-3 text-right">Avg Buy (+{commRateLabel}%)</th>
                        <th className="py-3.5 px-3 text-right">Sell / Mkt Price</th>
                        <th className="py-3.5 px-3 text-right">Buy Cost<br /><span className="normal-case font-medium text-slate-400">(Qty × Avg Buy)</span></th>
                        <th className="py-3.5 px-3 text-right">Market Value<br /><span className="normal-case font-medium text-slate-400">(Qty × Mkt Price)</span></th>
                        <th className="py-3.5 px-3 text-right">Commission<br /><span className="normal-case font-medium text-slate-400">(Paid)</span></th>
                        <th className="py-3.5 px-3 text-right bg-emerald-50/60 text-emerald-800">
                          Profit / Gain
                        </th>
                        <th className="py-3.5 px-3 text-right bg-rose-50/60 text-rose-800">
                          Loss
                        </th>
                        <th className="py-3.5 px-4 text-center">Graph</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {visibleHoldings.length === 0 ? (
                        <tr>
                          <td colSpan={13} className="py-12 text-center text-slate-400 text-sm">
                            কোনো শেয়ার রেকর্ড পাওয়া যায়নি। উপরে "Upload Trade PDF" বাটনে ক্লিক করে ট্রেডিং পিডিএফ আপলোড করুন।
                          </td>
                        </tr>
                      ) : (
                        visibleHoldings.map((row) => {
                          const isProfit = row.totalNetProfit >= 0;
                          const isSoldOutRow = row.status === 'SOLD OUT';
                          // A share bought before the first trade note (known only from a statement) has no recorded buy cost:
                          // derive its cost basis from what was received and the realized result
                          const costFromStatement = isSoldOutRow && !(row.totalBuyCost > 0);
                          const investedAmt = isSoldOutRow ? soldCost(row) : row.activeCost;
                          const valueAmt = isSoldOutRow ? row.totalSellNetProceeds : row.activeMarketValue;
                          const isSelected = selectedChartSymbol === row.instrument;
                          return (
                            <tr
                              key={row.instrument}
                              onClick={() =>
                                setSelectedChartSymbol(isSelected ? null : row.instrument)
                              }
                              className={`transition-colors cursor-pointer ${isSelected ? 'bg-sky-50/80' : 'hover:bg-slate-50/90'
                                }`}
                            >
                              <td className="py-3.5 px-4">
                                <div className="font-bold text-slate-900">{row.instrument}</div>
                                <span
                                  className={`inline-block mt-1 px-2 py-0.5 rounded text-[10px] font-bold ${row.status === 'SOLD OUT'
                                    ? 'bg-purple-100 text-purple-700'
                                    : row.status === 'PARTIAL SOLD'
                                      ? 'bg-amber-100 text-amber-800'
                                      : 'bg-sky-100 text-sky-700'
                                    }`}
                                >
                                  {row.status}
                                </span>
                                <div className="text-[10px] text-slate-400 mt-1 truncate max-w-[150px]">
                                  {sectorOf(row.instrument)}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 font-medium text-slate-600">{row.group}</td>
                              <td className="py-3.5 px-3 text-right font-mono text-xs">
                                <div className="text-slate-700">
                                  Buy: <strong>{row.totalBoughtQty}</strong>
                                </div>
                                <div className="text-purple-700">
                                  Sell: <strong>{row.totalSoldQty}</strong>
                                </div>
                                <div className="text-emerald-700">
                                  Bal: <strong>{row.remainingQty}</strong>
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-xs text-slate-600">
                                {row.buyDates.length > 0 ? (
                                  <div className="space-y-0.5">
                                    {row.buyDates.map((d) => (
                                      <button
                                        key={d}
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleSelectTradeDate(d);
                                        }}
                                        className="block px-2 py-0.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded font-mono w-fit"
                                      >
                                        {d}
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  '—'
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-xs text-slate-600">
                                {row.sellDates.length > 0 ? (
                                  <div className="space-y-0.5">
                                    {row.sellDates.map((d) => (
                                      <button
                                        key={d}
                                        type="button"
                                        onClick={(e) => {
                                          e.stopPropagation();
                                          handleSelectTradeDate(d);
                                        }}
                                        className="block px-2 py-0.5 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded font-mono w-fit"
                                      >
                                        {d}
                                      </button>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-slate-400">Not Sold</span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-right font-semibold text-blue-700">
                                ৳{row.avgBuyPrice.toFixed(2)}
                              </td>
                              <td className="py-3.5 px-3 text-right font-semibold text-slate-800">
                                ৳{row.latestMarketPrice.toFixed(2)}
                              </td>
                              <td className="py-3.5 px-3 text-right">
                                <div className="font-semibold text-slate-800">৳{fmt(investedAmt)}</div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {isSoldOutRow
                                    ? costFromStatement
                                    ? `${row.totalSoldQty} sh. cost basis (from statement)`
                                    : `${row.totalBoughtQty} sh. paid (incl. comm)`
                                    : `${row.remainingQty} × ৳${(investedAmt / Math.max(1, row.remainingQty)).toFixed(4)}`}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-right">
                                <div className="font-semibold text-slate-800">৳{fmt(valueAmt)}</div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  {isSoldOutRow
                                    ? `${row.totalSoldQty} sh. received (after comm)`
                                    : `${row.remainingQty} × ৳${row.latestMarketPrice.toFixed(2)}`}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-right">
                                <div className="font-semibold text-amber-700">৳{fmt(row.totalCommission)}</div>
                                <div className="text-[10px] text-slate-400 font-mono">
                                  Buy ৳{fmt(row.buyCommission)}
                                  {row.sellCommission > 0 ? ` · Sell ৳${fmt(row.sellCommission)}` : ''}
                                </div>
                              </td>
                              <td className="py-3.5 px-3 text-right bg-emerald-50/30">
                                {isProfit ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                                    +৳{row.totalNetProfit.toFixed(2)} ({row.profitPct.toFixed(2)}%)
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="py-3.5 px-3 text-right bg-rose-50/30">
                                {!isProfit ? (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                                    -৳{Math.abs(row.totalNetProfit).toFixed(2)} (
                                    {row.profitPct.toFixed(2)}%)
                                  </span>
                                ) : (
                                  <span className="text-slate-300">—</span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 text-center">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedChartSymbol(isSelected ? null : row.instrument);
                                  }}
                                  className={`px-2.5 py-1 rounded-lg border text-xs font-semibold transition-colors ${isSelected
                                    ? 'bg-[#0B2B4C] text-white border-[#0B2B4C]'
                                    : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                                    }`}
                                >
                                  {isSelected ? 'Close' : 'Graph'}
                                </button>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                    {visibleHoldings.length > 0 && (
                      <tfoot>
                        <tr className="bg-slate-50 border-t-2 border-slate-200 text-sm font-bold text-slate-800">
                          <td className="py-3.5 px-4" colSpan={7}>
                            TOTAL <span className="text-[11px] font-medium text-slate-500">{statusFilter === 'SOLD' ? '(Buy Cost & amount received for sold shares)' : '(Buy Cost & Market Value = current holdings only)'}</span>
                          </td>
                          <td className="py-3.5 px-3 text-right">৳{fmt(holdingsFooter.invested)}</td>
                          <td className="py-3.5 px-3 text-right">৳{fmt(holdingsFooter.value)}</td>
                          <td className="py-3.5 px-3 text-right text-amber-700">৳{fmt(holdingsFooter.commission)}</td>
                          <td className="py-3.5 px-3 text-right bg-emerald-50/40 text-emerald-700">
                            {holdingsFooter.net >= 0 ? `+৳${fmt(holdingsFooter.net)}` : ''}
                          </td>
                          <td className="py-3.5 px-3 text-right bg-rose-50/40 text-rose-700">
                            {holdingsFooter.net < 0 ? `-৳${fmt(Math.abs(holdingsFooter.net))}` : ''}
                          </td>
                          <td className="py-3.5 px-4" />
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
  
                <Suspense fallback={null}>
                  <ShareDetailGraph
                  shareRow={activeShareForGraph}
                  onClose={() => setSelectedChartSymbol(null)}
                />
                </Suspense>
              </section>
  );
}
