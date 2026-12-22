import { savePdf } from '../storage.js';
import { STORAGE_SESSION_KEY } from '../constants/storageKeys';

export function usePdfUpload(ctx) {
  const { currentUser, fileInputRef, importedHashes, marketPrices, pdfsByDate, selectedDate, setCurrentUser, setImportedHashes, setIsUploading, setMarketPrices, setPdfsByDate, setSelectedDate, setSelectedPdfId, setStatementSnapshots, setTrades, setUploadStatus, statementSnapshots, syncWorkspaceToCloud, trades } = ctx;

  const handlePdfUpload = async (e) => {
      const files = Array.from(e.target.files || []);
      if (files.length === 0) return;

      setIsUploading(true);
      setUploadStatus(null);

      let workingTrades = [...trades];
      let workingHashes = [...importedHashes];
      let workingMarketPrices = { ...marketPrices };
      let workingSnapshots = { ...statementSnapshots };
      let workingPdfMap = { ...pdfsByDate };
      let updatedUser = { ...currentUser };

      // Stores the original PDF (PC: server disk, Mobile: IndexedDB). Falls back to a temporary blob link.
      const storeFile = async (file) => {
        let url = URL.createObjectURL(file);
        let storageKey;
        if (currentUser?.uid && !currentUser.uid.startsWith('demo-')) {
          try {
            const saved = await savePdf(currentUser.uid, file);
            url = saved.url; // PC: link to the storage/pdfs folder | Mobile: served from IndexedDB
            storageKey = saved.storageKey;
          } catch (storageErr) {
            console.warn('PDF save failed, using temporary blob:', storageErr);
          }
        }
        return { url, storageKey };
      };

      let importedCount = 0;
      let duplicateFiles = [];
      let errorMessages = [];

      try {
        for (const file of files) {
          try {
            const { parseAndValidateTradePdf } = await import('../pdfParser');
            const result = await parseAndValidateTradePdf(file);

            const isDuplicate =
              workingHashes.includes(result.fileHash) ||
              workingHashes.includes(result.docFingerprint);

            if (isDuplicate) {
              duplicateFiles.push(file.name);
              continue;
            }

            workingHashes.push(result.fileHash, result.docFingerprint);

            // Stable internal document id derived from the file content (never changes for the same file),
            // kept separate from the random per-upload id used for selection in the UI.
            const contentHash = result.contentHash || result.fileHash;
            const docId = `doc-${contentHash.slice(0, 16)}`;

            if (result.docType === 'PORTFOLIO_STATEMENT') {
              workingSnapshots[result.detectedDate] = {
                date: result.detectedDate,
                docId,
                contentHash,
                sourcePdfName: file.name,
                parseCheck: result.parseCheck,
                holdings: result.holdings,
                totalDeposit: result.totalDeposit,
                ledgerBalance: result.ledgerBalance,
                availableBalance: result.availableBalance,
                purchasePower: result.purchasePower,
                statementTotalCost: result.statementTotalCost,
                statementTotalMarketValue: result.statementTotalMarketValue,
                sectors: result.sectors || [],
                cashDividends: result.cashDividends || [],
                cashDividendTotal: result.cashDividendTotal || 0,
                statementEquity: result.statementEquity,
                netDepositWithdraw: result.netDepositWithdraw,
                statementRealized: result.statementRealized,
                statementUnrealized: result.statementUnrealized,
                statementNetGain: result.statementNetGain
              };
              importedCount += 1;
            } else {
              const existingIds = new Set(workingTrades.map((t) => t.id));
              const newTrades = result.trades
                .filter((t) => !existingIds.has(t.id))
                .map((t) => ({ ...t, sourceDocId: docId })); // link each trade to the document it came from
              workingTrades = [...workingTrades, ...newTrades];
              importedCount += 1;
            }

            const { url: pdfViewUrl, storageKey: pdfStorageKey } = await storeFile(file);

            const pdfId = `${result.detectedDate}-${result.docType}-${crypto.randomUUID()}`;
            const pdfRecord = {
              id: pdfId,
              docId,
              contentHash,
              status: 'PARSED',
              url: pdfViewUrl,
              ...(pdfStorageKey ? { storageKey: pdfStorageKey } : {}),
              name: file.name,
              date: result.detectedDate,
              docType: result.docType
            };

            const existingList = Array.isArray(workingPdfMap[result.detectedDate])
              ? workingPdfMap[result.detectedDate]
              : [];
            // A re-issued PDF for the same date and type keeps the older record; only the version number grows
            // A file that was kept for review earlier and now parses correctly replaces its "Needs review" entry
            for (const dt of Object.keys(workingPdfMap)) {
              workingPdfMap[dt] = (Array.isArray(workingPdfMap[dt]) ? workingPdfMap[dt] : []).filter(
                (e) => !(e?.status === 'NEEDS_REVIEW' && e.contentHash === contentHash)
              );
              if (workingPdfMap[dt].length === 0) delete workingPdfMap[dt];
            }
            const currentList = Array.isArray(workingPdfMap[result.detectedDate]) ? workingPdfMap[result.detectedDate] : [];
            pdfRecord.version = currentList.filter((e) => e.docType === result.docType).length + 1;
            workingPdfMap[result.detectedDate] = [...currentList, pdfRecord];
          } catch (fileErr) {
            const preservable =
              fileErr?.name === 'PdfValidationError' && ['NOT_RECOGNIZED', 'NO_TRADES'].includes(fileErr.code);
            if (preservable) {
              // The file is a PDF with some brokerage context that we could not read: never lose it.
              // Keep the original for review (once per unique content) and tell the user clearly.
              const alreadyKept = Object.values(workingPdfMap)
                .flat()
                .some((e) => e && fileErr.fileHash && e.contentHash === fileErr.fileHash);
              if (!alreadyKept) {
                const { url, storageKey } = await storeFile(file);
                const reviewDate = fileErr.detectedDate || new Date().toISOString().split('T')[0];
                const list = Array.isArray(workingPdfMap[reviewDate]) ? workingPdfMap[reviewDate] : [];
                workingPdfMap[reviewDate] = [
                  ...list,
                  {
                    id: `${reviewDate}-REVIEW-${crypto.randomUUID()}`,
                    docId: `doc-${String(fileErr.fileHash || crypto.randomUUID()).slice(0, 16)}`,
                    contentHash: fileErr.fileHash,
                    status: 'NEEDS_REVIEW',
                    reviewReason: fileErr.reason,
                    url,
                    ...(storageKey ? { storageKey } : {}),
                    name: file.name,
                    date: reviewDate,
                    docType: 'UNPARSED'
                  }
                ];
              }
            }
            errorMessages.push(fileErr.message);
          }
        }

        // Recompute market prices strictly in chronological order so the LATEST PDF date always wins
        const sortedSnapshotDates = Object.keys(workingSnapshots).sort();
        for (const snapDate of sortedSnapshotDates) {
          const snap = workingSnapshots[snapDate];
          if (snap && Array.isArray(snap.holdings)) {
            for (const h of snap.holdings) {
              workingMarketPrices[h.instrument] = h.marketPrice;
            }
          }
        }

        // Always pick the latest Portfolio Statement date for Total Deposit Amount (never overwrite with older PDF)
        const latestSnapshotDate =
          sortedSnapshotDates.length > 0
            ? sortedSnapshotDates[sortedSnapshotDates.length - 1]
            : null;
        if (latestSnapshotDate && workingSnapshots[latestSnapshotDate]?.totalDeposit > 0) {
          updatedUser.depositAmount = workingSnapshots[latestSnapshotDate].totalDeposit;
        }

        // Always lock active date to the latest chronological date across all PDFs & trades
        const allSortedDates = [
          ...new Set([
            ...workingTrades.map((t) => t.date),
            ...Object.keys(workingPdfMap),
            ...sortedSnapshotDates
          ])
        ].sort();
        const newestOverallDate =
          allSortedDates.length > 0
            ? allSortedDates[allSortedDates.length - 1]
            : selectedDate;

        setTrades(workingTrades);
        setMarketPrices(workingMarketPrices);
        setStatementSnapshots(workingSnapshots);
        setImportedHashes(workingHashes);
        setPdfsByDate(workingPdfMap);

        if (newestOverallDate) {
          setSelectedDate(newestOverallDate);
          const newestPdfs = workingPdfMap[newestOverallDate];
          if (Array.isArray(newestPdfs) && newestPdfs.length > 0) {
            setSelectedPdfId(newestPdfs[newestPdfs.length - 1].id);
          }
        }

        if (updatedUser.depositAmount !== currentUser.depositAmount) {
          setCurrentUser(updatedUser);
          localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(updatedUser));
        }

        await syncWorkspaceToCloud(
          currentUser.uid,
          updatedUser,
          workingTrades,
          workingMarketPrices,
          workingHashes,
          workingPdfMap,
          workingSnapshots
        );

        if (duplicateFiles.length > 0 && importedCount === 0) {
          setUploadStatus({
            type: 'error',
            message: `ডাটা অটোমেটিক ইম্পোর্টেড আছে (${duplicateFiles.join(', ')})। একই PDF দ্বিতীয়বার আপলোড হবে না।`
          });
        } else {
          const parts = [];
          if (importedCount > 0) {
            parts.push(
              `${importedCount}টি নতুন PDF সফলভাবে স্টোর হয়েছে (সর্বশেষ তারিখ: ${newestOverallDate})`
            );
          }
          if (duplicateFiles.length > 0) {
            parts.push(`${duplicateFiles.length}টি ডুপ্লিকেট PDF স্কিপ করা হয়েছে`);
          }
          if (errorMessages.length > 0) parts.push(errorMessages.join(' | '));

          setUploadStatus({
            type: importedCount > 0 ? 'success' : 'error',
            message: parts.join(' • ')
          });
        }
      } finally {
        setIsUploading(false);
        if (fileInputRef.current) {
          fileInputRef.current.value = '';
        }
      }
    };

  return { handlePdfUpload };
}
