import { Layers, RefreshCw, Filter } from 'lucide-react';

export default function TabBar({ ctx }) {
  const { activeTab, pinTop, selectedDate, setActiveTab, setPinTop } = ctx;
  return (
  <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setActiveTab('full')}
                  className={`w-full sm:w-auto px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center sm:justify-start gap-2 transition-all ${activeTab === 'full'
                    ? 'bg-[#0B2B4C] text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                >
                  <Layers className="w-4 h-4 shrink-0" />
                  <span>Full Share Information (All Holdings &amp; Sold History)</span>
                </button>
  
                <button
                  type="button"
                  onClick={() => setActiveTab('perday')}
                  className={`w-full sm:w-auto px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center sm:justify-start gap-2 transition-all ${activeTab === 'perday'
                    ? 'bg-[#0B2B4C] text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                >
                  <RefreshCw className="w-4 h-4 shrink-0" />
                  <span>Per-Day Trading ({selectedDate || 'Select Date'})</span>
                </button>
  
                <button
                  type="button"
                  onClick={() => setActiveTab('summary')}
                  className={`w-full sm:w-auto px-3.5 sm:px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center sm:justify-start gap-2 transition-all ${activeTab === 'summary'
                    ? 'bg-[#0B2B4C] text-white shadow-sm'
                    : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                >
                  <Filter className="w-4 h-4 shrink-0" />
                  <span>Buying &amp; Selling Summary</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPinTop((v) => !v)}
                  title="উপরের অংশ স্ক্রলের সময় আটকে রাখুন / ছেড়ে দিন"
                  className={`hidden lg:flex sm:ml-auto px-3.5 py-2.5 rounded-xl text-xs font-semibold items-center gap-2 border transition-all ${pinTop
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100'
                    }`}
                >
                  <span>{pinTop ? '📌 Top pinned' : '📍 Pin top'}</span>
                </button>
              </div>
  );
}
