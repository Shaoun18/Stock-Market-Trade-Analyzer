import { TrendingUp, EyeOff, Eye, Download, Upload, LogOut } from 'lucide-react';
import { APP_MODE, isDemo } from '../storage.js';

export default function AppHeader({ ctx }) {
  const { currentUser, handleBackupExport, handleBackupImport, handleLogout, handleResetDemo, hasAnyUploadedPdf, pdfsForSelectedDate, setShowLeftPdf, showLeftPdf } = ctx;
  return (
  <header className="w-full bg-[#0B2B4C] text-white px-3 sm:px-6 lg:px-10 py-2.5 lg:py-3.5 shadow-md sticky top-0 z-30">
          <div className="w-full flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
            <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-amber-400 text-[#0B2B4C] flex items-center justify-center font-bold shadow shrink-0">
                <TrendingUp className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-bold text-sm sm:text-base md:text-lg tracking-tight truncate">
                    {currentUser.name}
                  </span>
                  <span className="px-2 py-0.5 bg-white/15 rounded text-[11px] sm:text-xs font-mono text-amber-300 shrink-0">
                    {currentUser.clientCode}
                  </span>
                </div>
                <p className="text-[11px] sm:text-xs text-slate-300 truncate">
                  {currentUser.brokerage} • BO: {currentUser.boId}
                </p>
              </div>
            </div>
  
            <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
              {hasAnyUploadedPdf && (
                <button
                  type="button"
                  onClick={() => setShowLeftPdf((prev) => !prev)}
                  className={`px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 sm:gap-2 transition-colors ${showLeftPdf
                    ? 'bg-amber-400 text-[#0B2B4C]'
                    : 'bg-white/10 hover:bg-white/20 text-white'
                    }`}
                >
                  {showLeftPdf ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                  <span>{showLeftPdf ? 'Hide PDF' : 'Show PDF'}</span>
                  {pdfsForSelectedDate.length > 1 && (
                    <span className="px-1.5 py-0.5 rounded-full bg-black/20 text-[10px] font-bold">
                      {pdfsForSelectedDate.length}
                    </span>
                  )}
                </button>
              )}
  
              <div className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-medium">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>{APP_MODE === 'mobile' ? 'Mobile Offline Mode' : 'PostgreSQL Local PC Mode'}</span>
              </div>
  
              {(APP_MODE === 'mobile' || isDemo(currentUser.uid)) && (
                <>
                  <button
                    type="button"
                    onClick={handleBackupExport}
                    title="Download a backup file of all your data"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/10 transition-colors"
                  >
                    <Download className="w-4 h-4" />
                    <span className="hidden sm:inline">Backup</span>
                  </button>
                  <label
                    title="Restore your data from a backup file"
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold border border-white/10 transition-colors cursor-pointer"
                  >
                    <Upload className="w-4 h-4" />
                    <span className="hidden sm:inline">Restore</span>
                    <input type="file" accept="application/json,.json" className="hidden" onChange={handleBackupImport} />
                  </label>
                </>
              )}
              {isDemo(currentUser.uid) && (
                <button
                  type="button"
                  onClick={handleResetDemo}
                  className="px-3 py-2 rounded-xl bg-amber-400 text-[#0B2B4C] text-xs font-bold"
                >
                  Reset demo
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="px-2.5 sm:px-3.5 py-1.5 sm:py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </header>
  );
}
