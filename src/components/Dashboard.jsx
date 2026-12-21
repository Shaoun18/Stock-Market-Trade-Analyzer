
import AppHeader from './AppHeader.jsx';
import DividendModal from './DividendModal.jsx';
import PdfSidePanel from './PdfSidePanel.jsx';
import KpiCards from './KpiCards.jsx';
import ControlsBar from './ControlsBar.jsx';
import TabBar from './TabBar.jsx';
import FullShareTab from './FullShareTab.jsx';
import PerDayTab from './PerDayTab.jsx';
import SummaryTab from './SummaryTab.jsx';

// Signed-in screen: composes the header, KPI cards, controls, tabs and the PDF side panel.
export default function Dashboard({ ctx }) {
  const { activeTab, loadError, pinTop, showLeftPdf } = ctx;
  return (
  <div className="min-h-screen w-full bg-slate-50 flex flex-col overflow-x-clip">
        <DividendModal ctx={ctx} />
      <AppHeader ctx={ctx} />
  
        <div className="flex-1 w-full px-3 sm:px-6 lg:px-10 py-4 sm:py-6 grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 items-start">
          <PdfSidePanel ctx={ctx} />
  
          <main
            className={
              showLeftPdf
                ? 'w-full lg:col-span-7 space-y-4 sm:space-y-6 min-w-0'
                : 'w-full lg:col-span-12 space-y-4 sm:space-y-6 min-w-0'
            }
          >
            {/* Sticky Top Section on Desktop: KPI Cards + Date/Search/Upload Controls + Tabs */}
            <div className={`${pinTop ? 'lg:sticky lg:top-[4.25rem]' : ''} relative z-20 bg-slate-50/95 backdrop-blur-sm pb-2 space-y-3 sm:space-y-4`}>
              {loadError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-xs font-semibold text-rose-700">
                  {loadError}
                </div>
              )}
  
              {/* Top 6 KPI Cards — follow the selected date */}
              <KpiCards ctx={ctx} />
  
              {/* Controls: Marked Calendar Picker + Search + Multi-PDF Upload (own stacking layer so the calendar popover stays on top) */}
              <ControlsBar ctx={ctx} />
  
              {/* Navigation Tabs */}
              <TabBar ctx={ctx} />
            </div>
  
            {activeTab === 'full' && (
              <FullShareTab ctx={ctx} />
            )}
  
            {activeTab === 'perday' && (
              <PerDayTab ctx={ctx} />
            )}
  
            {activeTab === 'summary' && (
              <SummaryTab ctx={ctx} />
            )}
          </main>
        </div>
      </div>
  );
}
