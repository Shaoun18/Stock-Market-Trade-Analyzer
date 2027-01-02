import { validateSignInFields, validateSignUpFields } from '../utils/validation';
import { DEMO_ACCOUNT } from '../demoData';
import { STORAGE_SESSION_KEY } from '../constants/storageKeys';
import { signIn, signUp, exportBackup, importBackup, signOut, ensureDemoAccount } from '../storage.js';

export function useAuthActions(ctx) {
  const { currentUser, loadWorkspaceData, loginEmail, loginPassword, setAuthError, setAuthMode, setCurrentUser, setImportedHashes, setIsAuthLoading, setLoginEmail, setLoginPassword, setLoginTouched, setMarketPrices, setPdfsByDate, setSelectedChartSymbol, setSelectedDate, setShowLeftPdf, setSignupBoId, setSignupClientCode, setSignupEmail, setSignupName, setSignupPassword, setSignupTouched, setStatementSnapshots, setTrades, setUploadStatus, signupBoId, signupBrokerage, signupClientCode, signupEmail, signupName, signupPassword, setSearchQuery, setStatusFilter, setSectorFilter, setActiveTab, syncWorkspaceToCloud, workspaceReadyRef } = ctx;

  const enterDemo = async () => {
    await ensureDemoAccount();
    const { password, ...profile } = DEMO_ACCOUNT;
    localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(profile));
    setCurrentUser(profile);
    await loadWorkspaceData(profile);
    setLoginEmail('');
    setLoginPassword('');
    setLoginTouched({});
  };

  // One-click demo from the sign-in screen
  const handleDemoLogin = async () => {
    setAuthError('');
    setIsAuthLoading(true);
    try {
      await enterDemo();
    } catch (err) {
      setAuthError(`Demo could not start: ${err.message}`);
    } finally {
      setIsAuthLoading(false);
    }
  };

  const handleResetDemo = async () => {
    if (!window.confirm('Reset the demo account to its original one-year data?')) return;
    await ensureDemoAccount(true);
    await loadWorkspaceData(currentUser);
    setUploadStatus({ type: 'success', message: 'Demo data restored.' });
  };

  const handleSignIn = async (e) => {
      e.preventDefault();
      setAuthError('');
      setLoginTouched({ email: true, password: true });

      const errs = validateSignInFields(loginEmail, loginPassword);
      if (Object.keys(errs).length > 0) {
        setAuthError(Object.values(errs)[0]);
        return;
      }

      setIsAuthLoading(true);
      const emailTrimmed = loginEmail.trim().toLowerCase();

      try {
        if (emailTrimmed === DEMO_ACCOUNT.email.toLowerCase() && loginPassword === DEMO_ACCOUNT.password) {
          await enterDemo();
          return;
        }

        const userObj = await signIn(emailTrimmed, loginPassword);
        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(userObj));
        setCurrentUser(userObj);
        await loadWorkspaceData(userObj);
        setLoginEmail('');
        setLoginPassword('');
        setLoginTouched({});
      } catch (err) {
        setAuthError(err.message || 'লগইন ব্যর্থ হয়েছে। ইমেইল ও পাসওয়ার্ড যাচাই করুন।');
      } finally {
        setIsAuthLoading(false);
      }
    };

  const handleSignUp = async (e) => {
      e.preventDefault();
      setAuthError('');
      setSignupTouched({
        name: true,
        clientCode: true,
        boId: true,
        email: true,
        password: true
      });

      const errs = validateSignUpFields({
        name: signupName,
        clientCode: signupClientCode,
        boId: signupBoId,
        email: signupEmail,
        password: signupPassword
      });

      if (Object.keys(errs).length > 0) {
        setAuthError(Object.values(errs)[0]);
        return;
      }

      setIsAuthLoading(true);

      try {
        const newUser = await signUp({
          name: signupName.trim(),
          clientCode: signupClientCode.trim(),
          boId: signupBoId.trim(),
          brokerage: signupBrokerage,
          email: signupEmail.trim(),
          password: signupPassword,
        });

        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(newUser));
        setCurrentUser(newUser);
        setTrades([]);
        setMarketPrices({});
        setPdfsByDate({});
        setStatementSnapshots({});
        setImportedHashes([]);
        workspaceReadyRef.current = true;
        setSelectedDate(new Date().toISOString().split('T')[0]);

        await syncWorkspaceToCloud(newUser.uid, newUser, [], {}, [], {}, {});

        setSignupName('');
        setSignupClientCode('');
        setSignupBoId('');
        setSignupEmail('');
        setSignupPassword('');
        setSignupTouched({});
      } catch (err) {
        setAuthError(err.message || 'অ্যাকাউন্ট তৈরি করতে সমস্যা হয়েছে।');
      } finally {
        setIsAuthLoading(false);
      }
    };

  // Mobile backup: download everything as one JSON file
  const handleBackupExport = async () => {
      try {
        const json = await exportBackup(currentUser.uid);
        const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
        const a = document.createElement('a');
        a.href = url;
        a.download = `dse-tracker-backup-${new Date().toISOString().slice(0, 10)}.json`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 2000);
        setUploadStatus({ type: 'success', message: 'Backup downloaded. Keep the file somewhere safe (Drive, email, etc.).' });
      } catch (err) {
        setUploadStatus({ type: 'error', message: `Backup failed: ${err.message}` });
      }
    };

  // Mobile restore: replaces the current data with the backup file contents
  const handleBackupImport = async (event) => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      if (file.size > 300 * 1024 * 1024) {
        setUploadStatus({ type: 'error', message: 'This file is too large to be a valid backup.' });
        return;
      }
      if (!window.confirm('Restore this backup? Your current data on this device will be REPLACED by the backup contents.')) return;
      try {
        const result = await importBackup(currentUser.uid, await file.text());
        const updatedUser = { ...currentUser, depositAmount: result.depositAmount };
        localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(updatedUser));
        setCurrentUser(updatedUser);
        await loadWorkspaceData(updatedUser);
        setUploadStatus({ type: 'success', message: `Backup restored: ${result.trades} trades and ${result.pdfs} PDF file(s).` });
      } catch (err) {
        setUploadStatus({ type: 'error', message: `Restore failed: ${err.message}` });
      }
    };

  const handleLogout = async () => {
      await signOut(); // invalidate the server session (token is read from the stored session)
      workspaceReadyRef.current = false;
      localStorage.removeItem(STORAGE_SESSION_KEY);
      setCurrentUser(null);
      setTrades([]);
      setPdfsByDate({});
      setStatementSnapshots({});
      setAuthMode('signin');
      setLoginEmail('');
      setLoginPassword('');
      setLoginTouched({});
      setSignupTouched({});
      setAuthError('');
      setUploadStatus(null);
      setShowLeftPdf(false);
      setSelectedChartSymbol(null);
      setMarketPrices({});
      setImportedHashes([]);
      setSearchQuery('');
      setStatusFilter('ALL');
      setSectorFilter('ALL');
      setActiveTab('full');
    };

  return { handleDemoLogin, handleResetDemo, handleSignIn, handleSignUp, handleBackupExport, handleBackupImport, handleLogout };
}
