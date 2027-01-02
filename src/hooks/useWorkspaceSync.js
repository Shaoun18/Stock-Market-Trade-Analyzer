import { STORAGE_SESSION_KEY } from '../constants/storageKeys';
import { saveWorkspace, loadWorkspace, ensureDemoAccount, isDemo } from '../storage.js';
import { useEffect } from 'react';
import { DEMO_ACCOUNT } from '../demoData';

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
      // Never write before the data has been loaded successfully (prevents overwriting with an empty workspace)
      if (!workspaceReadyRef.current) return;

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
        const data = await loadWorkspace(uid);
        loadedTrades = data.trades || [];
        loadedMkt = data.marketPrices || {};
        loadedPdfs = normalizePdfMap(data.pdfsByDate || {});
        loadedSnapshots = data.statementSnapshots || {};
        setImportedHashes(Array.isArray(data.importedHashes) ? data.importedHashes : []);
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
      // Remove demo data that older versions kept in localStorage (it included the demo password)
      // Very old versions also listed real accounts under this key, so only the demo entries are removed
      try {
        const users = JSON.parse(localStorage.getItem('dse_tracker_users_v6') || '[]');
        const real = users.filter((u) => !isDemo(u.uid));
        if (real.length) localStorage.setItem('dse_tracker_users_v6', JSON.stringify(real));
        else localStorage.removeItem('dse_tracker_users_v6');
      } catch {
        // Unreadable list: leave it untouched
      }
      Object.keys(localStorage)
        .filter((k) => k === 'dse_tracker_demo_version' || /^dse_tracker_(trades|mkt|stmt|hashes|pdf_map)_v\d_demo-/.test(k))
        .forEach((k) => localStorage.removeItem(k));

      const restore = async () => {
        const saved = localStorage.getItem(STORAGE_SESSION_KEY);
        if (!saved) return;
        let user;
        try {
          user = JSON.parse(saved);
          if (!user?.uid) throw new Error('Invalid session');
        } catch {
          localStorage.removeItem(STORAGE_SESSION_KEY);
          return;
        }
        try {
          if (isDemo(user.uid)) {
            await ensureDemoAccount();
            const { password, ...profile } = DEMO_ACCOUNT;
            user = profile;
          }
          setCurrentUser(user);
          await loadWorkspaceData(user);
        } catch (err) {
          // Keep the session: the failure may be temporary and a reload can recover
          console.error('Session restore failed:', err);
          setAuthError('Could not reopen your account. Reload the page to try again.');
        }
      };
      restore();
    }, []);

  return { normalizePdfMap, syncWorkspaceToCloud, loadWorkspaceData };
}
