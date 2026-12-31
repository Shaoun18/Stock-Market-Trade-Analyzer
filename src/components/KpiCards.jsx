import { fmt } from '../utils/format';
import { ArrowUpRight, ArrowDownRight } from 'lucide-react';

export default function KpiCards({ ctx }) {
  const { cashBalanceInfo, commRateLabel, currentUser, dividendInfo, effectiveDepositAmount, isMarketGain, latestStatementSnapshot, portfolioSummary, setIsDividendModalOpen, showLeftPdf } = ctx;
  return (
  <section
                className={`grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 ${showLeftPdf ? 'xl:grid-cols-3' : 'xl:grid-cols-3 2xl:grid-cols-6'}`}
              >
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm min-w-0">
                  <p className="text-[11px] font-medium text-slate-500 mb-0.5">Active Investor Account</p>
                  <p className="text-base sm:text-lg font-bold text-slate-900 truncate">{currentUser.name}</p>
                  <p className="text-[11px] sm:text-xs text-slate-500 mt-0.5 truncate">
                    {currentUser.email} • Code:{' '}
                    <strong className="text-slate-700">{currentUser.clientCode}</strong>
                  </p>
                </div>
  
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <p className="text-[11px] font-medium text-slate-500">Total Deposit Amount</p>
                    <span className="px-2 py-0.5 rounded bg-emerald-50 text-[10px] font-semibold text-emerald-700 truncate">
                      {latestStatementSnapshot ? `As of: ${latestStatementSnapshot.date}` : 'PDF Verified'}
                    </span>
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600">
                    ৳
                    {effectiveDepositAmount.toLocaleString('en-BD', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2
                    })}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">Auto-synced from latest Portfolio PDF</p>
                </div>
  
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <p className="text-[11px] font-medium text-slate-500">Account Balance (Cash)</p>
                    {cashBalanceInfo && (
                      <span className="px-2 py-0.5 rounded bg-sky-50 text-[10px] font-semibold text-sky-700 truncate">
                        {cashBalanceInfo.adjusted ? 'Est. incl. new trades' : `As of: ${cashBalanceInfo.asOf}`}
                      </span>
                    )}
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-sky-700">
                    {cashBalanceInfo ? `৳${fmt(cashBalanceInfo.amount)}` : '—'}
                  </p>
                  <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                    {cashBalanceInfo
                      ? cashBalanceInfo.purchasePower !== null
                        ? `Purchase power: ৳${fmt(cashBalanceInfo.purchasePower)}`
                        : cashBalanceInfo.adjusted
                          ? 'Statement balance + trades after it'
                          : 'Ledger balance from Portfolio PDF'
                      : 'Portfolio Statement PDF আপলোড করলে দেখাবে'}
                  </p>
                </div>
  
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm min-w-0">
                  <p className="text-[11px] font-medium text-slate-500 mb-0.5">Active Share Buying Cost</p>
                  <p className="text-xl sm:text-2xl font-bold text-emerald-600">
                    ৳
                    {portfolioSummary.totalActiveCost.toLocaleString('en-BD', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2
                    })}
                  </p>
                  <p className="text-[11px] sm:text-xs mt-0.5 flex items-center gap-1.5 flex-wrap">
                    <span className="text-slate-500">Market Value:</span>
                    <span
                      className={`font-bold px-2 py-0.5 rounded-md ${isMarketGain
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-rose-100 text-rose-700'
                        }`}
                    >
                      ৳
                      {portfolioSummary.totalActiveMarketValue.toLocaleString('en-BD', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}
                    </span>
                  </p>
                  <p className="text-[10px] mt-1 text-slate-400">
                    {portfolioSummary.source === 'statement'
                      ? `Official PDF value (statement ${portfolioSummary.statementDate})`
                      : 'Calculated from your trades (no matching statement total)'}
                  </p>
                  {portfolioSummary.rowsMismatch && (
                    <p className="text-[10px] mt-0.5 font-semibold text-amber-600">
                      ⚠ The share table adds up to ৳{fmt(portfolioSummary.rowsCostSum)}; the statement total is shown. Check for trades the statement does not include, or PDF rows that could not be read.
                    </p>
                  )}
                </div>
  
                <div
                  className={`p-3.5 sm:p-4 rounded-2xl border shadow-sm min-w-0 ${portfolioSummary.totalNetProfit >= 0
                    ? 'bg-emerald-50/70 border-emerald-200'
                    : 'bg-rose-50/70 border-rose-200'
                    }`}
                >
                  <p className="text-[11px] font-medium text-slate-600 mb-0.5 truncate">
                    Total Net Gain / Loss (Realized + Unrealized)
                  </p>
                  <p
                    className={`text-lg sm:text-xl font-bold flex items-center gap-1 flex-wrap ${portfolioSummary.totalNetProfit >= 0 ? 'text-emerald-600' : 'text-rose-600'
                      }`}
                  >
                    {portfolioSummary.totalNetProfit >= 0 ? (
                      <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    ) : (
                      <ArrowDownRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    )}
                    <span>
                      {portfolioSummary.totalNetProfit >= 0 ? '+' : ''}৳
                      {portfolioSummary.totalNetProfit.toLocaleString('en-BD', {
                        minimumFractionDigits: 2,
                        maximumFractionDigits: 2
                      })}{' '}
                      ({portfolioSummary.netPct >= 0 ? '+' : ''}
                      {portfolioSummary.netPct.toFixed(2)}%)
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5 truncate">
                    Cost incl. {commRateLabel}% buy commission • Realized after sell commission
                  </p>
                </div>
              
                <div className="bg-white p-3.5 sm:p-4 rounded-2xl border border-slate-200 shadow-sm min-w-0">
                  <div className="flex items-center justify-between gap-1 mb-0.5">
                    <p className="text-[11px] font-medium text-slate-500">Cash Dividend Receivable</p>
                    {dividendInfo.items.length > 0 && (
                      <span className="px-2 py-0.5 rounded bg-violet-50 text-[10px] font-semibold text-violet-700">
                        {dividendInfo.items.length} share{dividendInfo.items.length > 1 ? 's' : ''}
                      </span>
                    )}
                  </div>
                  <p className="text-xl sm:text-2xl font-bold text-violet-700">৳{fmt(dividendInfo.total)}</p>
                  <div className="mt-0.5 space-y-0.5">
                    {dividendInfo.items.length === 0 ? (
                      <p className="text-[11px] text-slate-400 truncate">কোনো ক্যাশ ডিভিডেন্ড পাওনা নেই</p>
                    ) : (
                      dividendInfo.items.slice(0, 2).map((d) => (
                        <p key={d.symbol + d.paymentDate} className="text-[11px] text-slate-500 truncate">
                          {d.symbol} ৳{fmt(d.amount)} • Pay: {d.paymentDate}
                        </p>
                      ))
                    )}
                    {dividendInfo.items.length > 2 && (
                      <button
                      type="button"
                      onClick={() => setIsDividendModalOpen(true)}
                      className="text-[11px] font-semibold text-violet-600 hover:text-violet-800 hover:underline"
                    >
                      +{dividendInfo.items.length - 2} more
                    </button>
                    )}
                  </div>
                </div>
              </section>
  );
}
