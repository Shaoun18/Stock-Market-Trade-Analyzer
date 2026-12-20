import { STORAGE_TRADES_PREFIX, STORAGE_MKT_PREFIX, STORAGE_STMT_PREFIX, STORAGE_HASH_PREFIX, STORAGE_PDF_MAP_PREFIX, STORAGE_SESSION_KEY, STORAGE_USERS_KEY, STORAGE_DEMO_VERSION_KEY } from '../constants/storageKeys';
import { saveWorkspace, loadWorkspace } from '../storage.js';
import { useEffect } from 'react';
import { DEMO_ACCOUNT, DEMO_DATA_VERSION, INITIAL_DEMO_TRADES, DEMO_MARKET_PRICES, DEMO_STATEMENT_SNAPSHOTS } from '../demoData';

export function useWorkspaceSync(ctx) {
  const { setAuthError, setCurrentUser, setImportedHashes, setLoadError, setMarketPrices, setPdfsByDate, setSelectedDate, setSelectedPdfId, setStatementSnapshots, setTrades, workspaceReadyRef } = ctx;

  const normalizePdfMap = (rawMap) => {
      const out = {};
      if (!rawMap || typeof rawMap !== 'object') return out;
      for (const [dt, val] of Object.entries(rawMap)) {
        if (dt === '__latest__') continue;
        if (Array.isArray(val)) {
          // Give older records a stable docId (defaults to their existing id) without changing anything else
          out[dt] = val.map((e) => (e && typeof e === 'object' ? { ...e, docId: e.docId || e.id } : e));
        } else if (val && typeof val === 'object' && val.url) {
          const legacyId = val.id || `${dt}-${val.name}`;
          out[dt] = [{ id: legacyId, ...val, docId: val.docId || legacyId }];
        }
      }
      return out;
    };

  const syncWorkspaceToCloud = async (
      uid,
      userProfile,
      nextTrades,
      nextMarketPrices,
      nextHashes,
      nextPdfMeta,
      nextSnapshots
    ) => {
      // Demo accounts keep their data in the browser (localStorage)
      // Never push data to the server before it has been loaded successfully (prevents overwriting with an empty workspace)
      if (uid && !uid.startsWith('demo-') && !workspaceReadyRef.current) return;

      if (uid && uid.startsWith('demo-')) {
        localStorage.setItem(STORAGE_TRADES_PREFIX + uid, JSON.stringify(nextTrades));
        localStorage.setItem(STORAGE_MKT_PREFIX + uid, JSON.stringify(nextMarketPrices));
        localStorage.setItem(STORAGE_STMT_PREFIX + uid, JSON.stringify(nextSnapshots || {}));
        localStorage.setItem(STORAGE_HASH_PREFIX + uid, JSON.stringify(nextHashes));
        return;
      }

      const serializablePdfMeta = {};
      for (const [dt, list] of Object.entries(nextPdfMeta || {})) {
        if (Array.isArray(list)) {
          const persistent = list.filter((entry) => entry && entry.url && (entry.storageKey || !entry.url.startsWith('blob:')));
          if (persistent.length > 0) {
            serializablePdfMeta[dt] = persistent;
          }
        }
      }

      try {
        await saveWorkspace(uid, {
          profile: userProfile,
          trades: nextTrades,
          marketPrices: nextMarketPrices,
          statementSnapshots: nextSnapshots || {},
          importedHashes: nextHashes,
          pdfsByDate: serializablePdfMeta,
        });
      } catch (err) {
        console.error('Storage sync error:', err);
      }
    };

  const loadWorkspaceData = async (userObj) => {
      const uid = userObj.uid;
      let loadedTrades = [];
      let loadedMkt = {};
      let loadedPdfs = {};
      let loadedSnapshots = {};

      workspaceReadyRef.current = false;
      setLoadError('');
      try {
        if (uid.startsWith('demo-')) {
          loadedTrades = JSON.parse(localStorage.getItem(STORAGE_TRADES_PREFIX + uid) || '[]');
          loadedMkt = JSON.parse(localStorage.getItem(STORAGE_MKT_PREFIX + uid) || '{}');
          loadedPdfs = normalizePdfMap(JSON.parse(localStorage.getItem(STORAGE_PDF_MAP_PREFIX + uid) || '{}'));
          loadedSnapshots = JSON.parse(localStorage.getItem(STORAGE_STMT_PREFIX + uid) || '{}');
          setImportedHashes(JSON.parse(localStorage.getItem(STORAGE_HASH_PREFIX + uid) || '[]'));
        } else {
          const data = await loadWorkspace(uid);
          loadedTrades = data.trades || [];
          loadedMkt = data.marketPrices || {};
          loadedPdfs = normalizePdfMap(data.pdfsByDate || {});
          loadedSnapshots = data.statementSnapshots || {};
          setImportedHashes(Array.isArray(data.importedHashes) ? data.importedHashes : []);
        }
        workspaceReadyRef.current = true;
      } catch (err) {
        console.error('Storage load error:', err);
        if (err.code === 'AUTH') {
          localStorage.removeItem(STORAGE_SESSION_KEY);
          setCurrentUser(null);
          setAuthError('Your session has expired. Please sign in again.');
          return;
        }
        setLoadError('Could not load your data from the server. Changes will not be saved until the connection is restored — reload the page to retry.');
      }

      setTrades(loadedTrades);
      setMarketPrices(loadedMkt);
      setPdfsByDate(loadedPdfs);
      setStatementSnapshots(loadedSnapshots);

      // Always default to the latest chronological date across all stored data
      const allDates = [
        ...new Set([...loadedTrades.map((t) => t.date), ...Object.keys(loadedPdfs), ...Object.keys(loadedSnapshots)])
      ].sort();
      if (allDates.length > 0) {
        const latestDt = allDates[allDates.length - 1];
        setSelectedDate(latestDt);
        if (loadedPdfs[latestDt]?.length > 0) {
          setSelectedPdfId(loadedPdfs[latestDt][loadedPdfs[latestDt].length - 1].id);
        }
      } else {
        setSelectedDate(new Date().toISOString().split('T')[0]);
      }
    };

  useEffect(() => {
      const existingUsersRaw = localStorage.getItem(STORAGE_USERS_KEY);
      let users = existingUsersRaw ? JSON.parse(existingUsersRaw) : [];

      users = users.filter((u) => u.uid !== 'demo-shaoun-br8576');
      const tanvirExists = users.some((u) => u.email.toLowerCase() === DEMO_ACCOUNT.email.toLowerCase());
      if (!tanvirExists) {
        users.push(DEMO_ACCOUNT);
      }
      localStorage.setItem(STORAGE_USERS_KEY, JSON.stringify(users));

      // Demo data (trades + market prices + portfolio statement): replaced automatically when the demo version changes
      if (localStorage.getItem(STORAGE_DEMO_VERSION_KEY) !== DEMO_DATA_VERSION) {
        const du = DEMO_ACCOUNT.uid;
        localStorage.setItem(STORAGE_TRADES_PREFIX + du, JSON.stringify(INITIAL_DEMO_TRADES));
        localStorage.setItem(STORAGE_MKT_PREFIX + du, JSON.stringify(DEMO_MARKET_PRICES));
        localStorage.setItem(STORAGE_STMT_PREFIX + du, JSON.stringify(DEMO_STATEMENT_SNAPSHOTS));
        localStorage.setItem(STORAGE_PDF_MAP_PREFIX + du, JSON.stringify({}));
        localStorage.setItem(STORAGE_HASH_PREFIX + du, JSON.stringify([]));
        localStorage.setItem(STORAGE_DEMO_VERSION_KEY, DEMO_DATA_VERSION);
      }

      const savedSession = localStorage.getItem(STORAGE_SESSION_KEY);
      if (savedSession) {
        try {
          const parsedUser = JSON.parse(savedSession);
          setCurrentUser(parsedUser);
          loadWorkspaceData(parsedUser);
        } catch {
          localStorage.removeItem(STORAGE_SESSION_KEY);
        }
      }
    }, []);

  return { normalizePdfMap, syncWorkspaceToCloud, loadWorkspaceData };
}
