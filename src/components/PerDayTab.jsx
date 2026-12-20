import { Calendar } from 'lucide-react';

export default function PerDayTab({ ctx }) {
  const { commRate, commRateLabel, fullShareHoldings, perDayTrades, selectedDate } = ctx;
  return (
  <section className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
                <div className="px-4 sm:px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <Calendar className="w-5 h-5 text-[#0B2B4C] shrink-0" />
                    <h2 className="font-bold text-slate-900 text-sm sm:text-base">
                      Per-Day Trading Orders — {selectedDate}
                    </h2>
                    <span className="px-2.5 py-0.5 rounded-full bg-blue-50 text-blue-700 text-xs font-semibold">
                      {perDayTrades.length} Trades
                    </span>
                  </div>
                  <p className="text-xs text-slate-500">
                    ক্যালেন্ডারে তারিখ সিলেক্ট করলে ওই দিনের বাই-সেল অর্ডার দেখা যাবে (PDF দেখতে উপরের Show PDF বাটনে ক্লিক করুন)
                  </p>
                </div>
  
                <div className="tbl-scroll">
                  <table className="w-full text-left border-collapse min-w-[720px]">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-bold uppercase tracking-wider text-slate-600">
                        <th className="py-3.5 px-4">Date</th>
                        <th className="py-3.5 px-3">Type</th>
                        <th className="py-3.5 px-3">Instrument</th>
                        <th className="py-3.5 px-3">Gr</th>
                        <th className="py-3.5 px-3 text-right">Qty</th>
                        <th className="py-3.5 px-3 text-right">Buying Price (Tk.)</th>
                        <th className="py-3.5 px-3 text-right">Selling Price (Tk.)</th>
                        <th className="py-3.5 px-3 text-right">Comm ({commRateLabel}%)</th>
                        <th className="py-3.5 px-4 text-right">Net Impact</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-sm">
                      {perDayTrades.length === 0 ? (
                        <tr>
                          <td colSpan={9} className="py-12 text-center text-slate-400 text-sm">
                            <strong>{selectedDate}</strong> তারিখে কোনো ডেইলি বাই/সেল অর্ডার রেকর্ড নেই। ক্যালেন্ডার থেকে সবুজ চিহ্নিত তারিখ বাছাই করুন।
                          </td>
                        </tr>
                      ) : (
                        perDayTrades.map((tr) => {
                          const gross =
                            Number(tr.qty) *
                            Number(tr.type === 'BUY' ? tr.buyPrice : tr.sellPrice);
                          const comm =
                            Number(tr.commission) > 0
                              ? Number(tr.commission)
                              : Number((gross * commRate).toFixed(2));
                          const matchedHolding = fullShareHoldings.find(
                            (h) => h.instrument === tr.instrument.toUpperCase()
                          );
                          const effectiveBuyPriceWithComm =
                            Number(tr.buyPrice) > 0
                              ? Number(tr.buyPrice) * (1 + commRate)
                              : matchedHolding?.avgBuyPrice || Number(tr.sellPrice) * (1 + commRate);
                          const pnl =
                            tr.type === 'SELL'
                              ? Number(
                                (
                                  gross -
                                  comm -
                                  effectiveBuyPriceWithComm * Number(tr.qty)
                                ).toFixed(2)
                              )
                              : -comm;
                          return (
                            <tr key={tr.id} className="hover:bg-slate-50">
                              <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                                {tr.date}
                              </td>
                              <td className="py-3.5 px-3">
                                <span
                                  className={`px-2.5 py-1 rounded-md text-xs font-bold ${tr.type === 'BUY'
                                    ? 'bg-blue-100 text-blue-700'
                                    : 'bg-purple-100 text-purple-700'
                                    }`}
                                >
                                  {tr.type}
                                </span>
                              </td>
                              <td className="py-3.5 px-3 font-bold text-slate-900">
                                {tr.instrument}
                              </td>
                              <td className="py-3.5 px-3 text-slate-600">{tr.group}</td>
                              <td className="py-3.5 px-3 text-right font-semibold">{tr.qty}</td>
                              <td className="py-3.5 px-3 text-right font-semibold text-blue-700">
                                ৳{Number(tr.buyPrice).toFixed(2)}
                              </td>
                              <td className="py-3.5 px-3 text-right font-semibold text-slate-800">
                                ৳{Number(tr.sellPrice).toFixed(2)}
                              </td>
                              <td className="py-3.5 px-3 text-right text-slate-500">
                                ৳{comm.toFixed(2)}
                              </td>
                              <td className="py-3.5 px-4 text-right">
                                <span
                                  className={`px-2.5 py-1 rounded-full text-xs font-bold ${pnl >= 0
                                    ? 'bg-emerald-100 text-emerald-800'
                                    : 'bg-rose-100 text-rose-800'
                                    }`}
                                >
                                  {pnl >= 0
                                    ? `+৳${pnl.toFixed(2)}`
                                    : `-৳${Math.abs(pnl).toFixed(2)}`}
                                </span>
                              </td>
                            </tr>
                          );
                        })
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
  );
}
