import { useState, useMemo, useRef, useEffect } from 'react';
import { detectCommissionRate, formatRatePct } from '../commission.js';

export function usePortfolioState(ctx) {

  const [trades, setTrades] = useState([]);

  // Brokerage commission rate, detected automatically from the commissions printed on the user's trade PDFs
  const commRate = useMemo(() => detectCommissionRate(trades), [trades]);

  const commRateLabel = formatRatePct(commRate);

  const [marketPrices, setMarketPrices] = useState({});

  const [statementSnapshots, setStatementSnapshots] = useState({});

  const [importedHashes, setImportedHashes] = useState([]);

  const workspaceReadyRef = useRef(false);

  const [loadError, setLoadError] = useState('');

  const [isDividendModalOpen, setIsDividendModalOpen] = useState(false);
  const [calendarPnlMode, setCalendarPnlMode] = useState('TOTAL'); // 'TOTAL' | 'DAILY'
  const [statusFilter, setStatusFilter] = useState('ALL');

  const [sectorFilter, setSectorFilter] = useState('ALL');

  const [pinTop, setPinTop] = useState(() => localStorage.getItem('dse_pin_top') !== '0');

  useEffect(() => {
      document.body.classList.toggle('pin-on', pinTop);
      localStorage.setItem('dse_pin_top', pinTop ? '1' : '0');
    }, [pinTop]);

  const [pdfsByDate, setPdfsByDate] = useState({});

  const [selectedPdfId, setSelectedPdfId] = useState('');

  const [activeTab, setActiveTab] = useState('full');

  const [selectedDate, setSelectedDate] = useState('');

  const [calendarMonth, setCalendarMonth] = useState(() => new Date('2026-11-01'));

  const [isCalendarOpen, setIsCalendarOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');

  const [selectedChartSymbol, setSelectedChartSymbol] = useState(null);

  const [uploadStatus, setUploadStatus] = useState(null);

  const [isUploading, setIsUploading] = useState(false);

  const [showLeftPdf, setShowLeftPdf] = useState(false);

  const fileInputRef = useRef(null);

  const calendarPopoverRef = useRef(null);

  const [summaryFilter, setSummaryFilter] = useState('1M');

  const [summaryTradeTypeFilter, setSummaryTradeTypeFilter] = useState('ALL');

  // 'ALL' | 'BUY' | 'SOLD'
  const [customStartDate, setCustomStartDate] = useState('');

  const [customEndDate, setCustomEndDate] = useState('');

  return { calendarPnlMode, setCalendarPnlMode, isDividendModalOpen, setIsDividendModalOpen, trades, setTrades, commRate, commRateLabel, marketPrices, setMarketPrices, statementSnapshots, setStatementSnapshots, importedHashes, setImportedHashes, workspaceReadyRef, loadError, setLoadError, statusFilter, setStatusFilter, sectorFilter, setSectorFilter, pinTop, setPinTop, pdfsByDate, setPdfsByDate, selectedPdfId, setSelectedPdfId, activeTab, setActiveTab, selectedDate, setSelectedDate, calendarMonth, setCalendarMonth, isCalendarOpen, setIsCalendarOpen, searchQuery, setSearchQuery, selectedChartSymbol, setSelectedChartSymbol, uploadStatus, setUploadStatus, isUploading, setIsUploading, showLeftPdf, setShowLeftPdf, fileInputRef, calendarPopoverRef, summaryFilter, setSummaryFilter, summaryTradeTypeFilter, setSummaryTradeTypeFilter, customStartDate, setCustomStartDate, customEndDate, setCustomEndDate };
}
