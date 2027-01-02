import { DEMO_ACCOUNT, DEMO_DATA_VERSION, INITIAL_DEMO_TRADES, DEMO_MARKET_PRICES, DEMO_STATEMENT_SNAPSHOTS } from './demoData.js';
import { statementLines, tradeNoteLines, linesToPdf } from './utils/samplePdfs.js';

// ---------------------------------------------------------------
// Storage adapter: one codebase, two storage back ends.
//   PC     (npm run dev + npm run server) -> PostgreSQL + PDFs on the PC's disk
//   Mobile (npm run build:mobile)         -> the phone's browser database (IndexedDB), no server needed
// The mode is selected by VITE_APP_MODE (set to "mobile" in .env.mobile).
// ---------------------------------------------------------------

export const APP_MODE = import.meta.env.VITE_APP_MODE === 'mobile' ? 'mobile' : 'pc';
const API_BASE = 'http://localhost:5000/api';

/* ======================= PC MODE (PostgreSQL) ======================= */

const SESSION_KEY = 'dse_tracker_active_session_v6';

// Read the API session token saved at sign-in
function getToken() {
  try {
    return JSON.parse(localStorage.getItem(SESSION_KEY) || '{}').token || '';
  } catch {
    return '';
  }
}

async function api(path, options = {}) {
  const headers = { ...(options.headers || {}) };
  const token = getToken();
  if (token) headers.Authorization = `Bearer ${token}`;
  let res;
  try {
    res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    // fetch() only throws when no HTTP response arrived at all (server stopped, wrong port, blocked by CORS)
    const err = new Error('সার্ভারের সাথে সংযোগ করা যাচ্ছে না। টার্মিনালে `npm run server` চালু আছে কিনা এবং PostgreSQL চালু আছে কিনা দেখুন। (Cannot reach the local server at http://localhost:5000)');
    err.code = 'NETWORK';
    throw err;
  }
  let data = {};
  try {
    data = await res.json();
  } catch {
    /* non-JSON response */
  }
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.code = res.status === 401 ? 'AUTH' : 'HTTP';
    throw err;
  }
  return data;
}

const jsonPost = (body) => ({
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(body),
});

const pcStorage = {
  exportBackup: async () => {
    throw new Error('Backup is available in the mobile version only.');
  },
  importBackup: async () => {
    throw new Error('Restore is available in the mobile version only.');
  },
  signIn: (email, password) => api('/auth/signin', jsonPost({ email, password })),
  signUp: (payload) => api('/auth/signup', jsonPost(payload)),
  async signOut() {
    try {
      await api('/auth/signout', { method: 'POST' });
    } catch {
      /* ignore: the local session is cleared anyway */
    }
  },
  loadWorkspace: (uid) => api(`/workspace/${uid}`),
  async saveWorkspace(uid, body) {
    await api(`/workspace/${uid}`, jsonPost(body));
  },
  async savePdf(uid, file) {
    const formData = new FormData();
    formData.append('pdf', file);
    const data = await api(`/upload-pdf/${uid}`, { method: 'POST', body: formData });
    return { url: data.url };
  },
};

/* ====================== MOBILE MODE (IndexedDB) ===================== */

const DB_NAME = 'dse_tracker_mobile';
const DB_VERSION = 1;
let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('users')) {
        const users = db.createObjectStore('users', { keyPath: 'uid' });
        users.createIndex('email', 'email', { unique: true });
      }
      if (!db.objectStoreNames.contains('workspaces')) {
        db.createObjectStore('workspaces', { keyPath: 'uid' });
      }
      if (!db.objectStoreNames.contains('pdfs')) {
        db.createObjectStore('pdfs', { keyPath: 'key' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function idb(storeName, mode, fn) {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    const req = fn(store);
    tx.oncomplete = () => resolve(req ? req.result : undefined);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

// PBKDF2-SHA256 (150k iterations). The legacy single-round SHA-256 scheme is still accepted and upgraded on login.
const PBKDF2_ITERATIONS = 150000;

async function hashPassword(password, salt, algo = 'pbkdf2') {
  const enc = new TextEncoder();
  if (!globalThis.crypto?.subtle) return `${salt}:${password}`; // very old browsers only
  if (algo === 'sha256') {
    const buf = await crypto.subtle.digest('SHA-256', enc.encode(`${salt}:${password}`));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode(salt), iterations: PBKDF2_ITERATIONS },
    key,
    256
  );
  return Array.from(new Uint8Array(bits)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

function publicUser(u) {
  return {
    uid: u.uid,
    name: u.name,
    clientCode: u.clientCode,
    boId: u.boId,
    brokerage: u.brokerage,
    email: u.email,
    depositAmount: Number(u.depositAmount || 0),
  };
}

// Reads a Blob as a base64 string (without the data-URL prefix)
function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] || '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(b64, type) {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
}

const BACKUP_APP_ID = 'dse-tracker-backup';
const BACKUP_SCHEMA = 1;

const mobileStorage = {
  async signOut() {},

  // Backup: everything for one user (trades, prices, statements, PDF files) as a single JSON string
  async exportBackup(uid) {
    const user = await idb('users', 'readonly', (s) => s.get(uid));
    const ws = (await idb('workspaces', 'readonly', (s) => s.get(uid))) || {};
    const allPdfs = await idb('pdfs', 'readonly', (s) => s.getAll());
    const prefix = `${uid}/`;

    const pdfs = [];
    for (const rec of allPdfs.filter((r) => r.key.startsWith(prefix))) {
      pdfs.push({ key: rec.key.slice(prefix.length), name: rec.name, data: await blobToBase64(rec.blob) });
    }

    // Store PDF keys without the user id so the backup can be restored into any account
    const pdfsByDate = {};
    for (const [dt, list] of Object.entries(ws.pdfsByDate || {})) {
      pdfsByDate[dt] = (list || [])
        .filter((e) => e?.storageKey)
        .map((e) => ({ ...e, storageKey: e.storageKey.startsWith(prefix) ? e.storageKey.slice(prefix.length) : e.storageKey }));
    }

    return JSON.stringify({
      app: BACKUP_APP_ID,
      schema: BACKUP_SCHEMA,
      exportedAt: new Date().toISOString(),
      profile: { depositAmount: Number(user?.depositAmount || 0) },
      workspace: {
        trades: ws.trades || [],
        marketPrices: ws.marketPrices || {},
        statementSnapshots: ws.statementSnapshots || {},
        importedHashes: ws.importedHashes || [],
        pdfsByDate,
      },
      pdfs,
    });
  },

  // Restore: validates the file, then REPLACES the current user's data with the backup contents
  async importBackup(uid, text) {
    let data;
    try {
      data = JSON.parse(text);
    } catch {
      throw new Error('This file is not a valid backup (invalid JSON).');
    }
    const w = data?.workspace;
    const isObj = (v) => v && typeof v === 'object' && !Array.isArray(v);
    if (
      data?.app !== BACKUP_APP_ID ||
      data?.schema !== BACKUP_SCHEMA ||
      !isObj(w) ||
      !Array.isArray(w.trades) ||
      !isObj(w.marketPrices) ||
      !isObj(w.statementSnapshots) ||
      !Array.isArray(w.importedHashes) ||
      !isObj(w.pdfsByDate) ||
      !Array.isArray(data.pdfs)
    ) {
      throw new Error('This file is not a DSE Tracker backup.');
    }

    // Decode and validate every PDF before touching the existing data
    const prefix = `${uid}/`;
    const newPdfs = [];
    for (const p of data.pdfs) {
      if (typeof p?.key !== 'string' || typeof p?.data !== 'string') continue;
      const blob = base64ToBlob(p.data, 'application/pdf');
      const head = await blob.slice(0, 5).text();
      if (head !== '%PDF-') continue; // skip anything that is not a real PDF
      newPdfs.push({ key: prefix + p.key, name: String(p.name || 'document.pdf'), blob });
    }
    const validKeys = new Set(newPdfs.map((p) => p.key));

    const pdfsByDate = {};
    for (const [dt, list] of Object.entries(w.pdfsByDate)) {
      const kept = (Array.isArray(list) ? list : [])
        .filter((e) => typeof e?.storageKey === 'string' && validKeys.has(prefix + e.storageKey))
        .map((e) => ({ ...e, storageKey: prefix + e.storageKey }));
      if (kept.length > 0) pdfsByDate[dt] = kept;
    }

    // Remove the user's current PDFs, then write the restored data
    const existing = await idb('pdfs', 'readonly', (s) => s.getAllKeys());
    for (const key of existing.filter((k) => String(k).startsWith(prefix))) {
      await idb('pdfs', 'readwrite', (s) => s.delete(key));
    }
    for (const rec of newPdfs) await idb('pdfs', 'readwrite', (s) => s.put(rec));

    await idb('workspaces', 'readwrite', (s) =>
      s.put({
        uid,
        trades: w.trades,
        marketPrices: w.marketPrices,
        statementSnapshots: w.statementSnapshots,
        importedHashes: w.importedHashes,
        pdfsByDate,
        updatedAt: Date.now(),
      })
    );

    const deposit = Number(data.profile?.depositAmount);
    if (Number.isFinite(deposit)) {
      const user = await idb('users', 'readonly', (s) => s.get(uid));
      if (user) {
        user.depositAmount = deposit;
        await idb('users', 'readwrite', (s) => s.put(user));
      }
    }
    return { depositAmount: Number.isFinite(deposit) ? deposit : 0, trades: w.trades.length, pdfs: newPdfs.length };
  },
  async signUp({ name, clientCode, boId, brokerage, email, password }) {
    const emailLower = email.trim().toLowerCase();
    const existing = await idb('users', 'readonly', (s) => s.index('email').get(emailLower));
    if (existing) throw new Error('এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট খোলা আছে।');

    const uid = 'user-' + Date.now();
    const salt = Array.from(crypto.getRandomValues(new Uint8Array(16)))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    const user = {
      uid,
      name,
      clientCode: clientCode.toUpperCase(),
      boId,
      brokerage,
      email: emailLower,
      salt,
      algo: 'pbkdf2',
      passwordHash: await hashPassword(password, salt, 'pbkdf2'),
      depositAmount: 0,
    };
    await idb('users', 'readwrite', (s) => s.add(user));
    await idb('workspaces', 'readwrite', (s) =>
      s.put({ uid, trades: [], marketPrices: {}, statementSnapshots: {}, importedHashes: [], pdfsByDate: {} })
    );
    return publicUser(user);
  },

  async signIn(email, password) {
    const user = await idb('users', 'readonly', (s) => s.index('email').get(email.trim().toLowerCase()));
    const algo = user?.algo || 'sha256';
    if (!user || (await hashPassword(password, user.salt, algo)) !== user.passwordHash) {
      throw new Error('ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।');
    }
    if (algo !== 'pbkdf2') {
      // Upgrade a legacy hash to PBKDF2 after a successful login
      user.algo = 'pbkdf2';
      user.passwordHash = await hashPassword(password, user.salt, 'pbkdf2');
      await idb('users', 'readwrite', (st) => st.put(user));
    }
    return publicUser(user);
  },

  async loadWorkspace(uid) {
    const ws = await idb('workspaces', 'readonly', (s) => s.get(uid));
    if (!ws) {
      return { trades: [], marketPrices: {}, statementSnapshots: {}, importedHashes: [], pdfsByDate: {} };
    }
    // Re-create viewable links from the stored PDF blobs
    const pdfsByDate = {};
    for (const [dt, list] of Object.entries(ws.pdfsByDate || {})) {
      if (!Array.isArray(list)) continue;
      const resolved = [];
      for (const entry of list) {
        if (!entry?.storageKey) continue;
        const rec = await idb('pdfs', 'readonly', (s) => s.get(entry.storageKey));
        if (rec?.blob) resolved.push({ ...entry, url: URL.createObjectURL(rec.blob) });
      }
      if (resolved.length > 0) pdfsByDate[dt] = resolved;
    }
    return { ...ws, pdfsByDate };
  },

  async saveWorkspace(uid, body) {
    const { profile, trades, marketPrices, statementSnapshots, importedHashes, pdfsByDate } = body;

    if (profile && typeof profile.depositAmount === 'number') {
      const user = await idb('users', 'readonly', (s) => s.get(uid));
      if (user) {
        user.depositAmount = profile.depositAmount;
        await idb('users', 'readwrite', (s) => s.put(user));
      }
    }

    // Temporary blob: URLs are never persisted; only the storageKey is kept
    const cleanPdfs = {};
    for (const [dt, list] of Object.entries(pdfsByDate || {})) {
      const kept = (list || []).filter((e) => e?.storageKey).map(({ url, ...rest }) => rest);
      if (kept.length > 0) cleanPdfs[dt] = kept;
    }

    await idb('workspaces', 'readwrite', (s) =>
      s.put({
        uid,
        trades: trades || [],
        marketPrices: marketPrices || {},
        statementSnapshots: statementSnapshots || {},
        importedHashes: importedHashes || [],
        pdfsByDate: cleanPdfs,
        updatedAt: Date.now(),
      })
    );
  },

  async savePdf(uid, file) {
    const storageKey = `${uid}/${Date.now()}_${file.name}`;
    await idb('pdfs', 'readwrite', (s) => s.put({ key: storageKey, name: file.name, blob: file }));
    return { url: URL.createObjectURL(file), storageKey };
  },
};

/* ============================== Export ============================== */

const impl = APP_MODE === 'mobile' ? mobileStorage : pcStorage;

export const signIn = impl.signIn;
export const signUp = impl.signUp;
export const signOut = impl.signOut;

// The demo account always lives in the browser database, so every feature works for it in both modes
export const isDemo = (uid) => String(uid || '').startsWith('demo-');
const route = (name) => (uid, ...args) => (isDemo(uid) ? mobileStorage : impl)[name](uid, ...args);
export const exportBackup = route('exportBackup');
export const importBackup = route('importBackup');
export const loadWorkspace = route('loadWorkspace');
export const saveWorkspace = route('saveWorkspace');
export const savePdf = route('savePdf');

async function seedDemo(force) {
  const uid = DEMO_ACCOUNT.uid;
  const current = await idb('users', 'readonly', (s) => s.get(uid));
  if (!force && current?.demoVersion === DEMO_DATA_VERSION) return;

  const oldKeys = await idb('pdfs', 'readonly', (s) => s.getAllKeys());
  for (const key of oldKeys.filter((k) => String(k).startsWith(`${uid}/`))) {
    await idb('pdfs', 'readwrite', (s) => s.delete(key));
  }

  // Two readable sample PDFs: the latest statement and the latest trade day
  const { jsPDF } = await import('jspdf');
  const statementDate = Object.keys(DEMO_STATEMENT_SNAPSHOTS).sort().pop();
  const tradeDate = INITIAL_DEMO_TRADES[INITIAL_DEMO_TRADES.length - 1].date;
  const samples = [
    ['PORTFOLIO_STATEMENT', statementDate, statementLines(DEMO_ACCOUNT, DEMO_STATEMENT_SNAPSHOTS[statementDate])],
    ['TRADE_CONFIRMATION', tradeDate, tradeNoteLines(DEMO_ACCOUNT, tradeDate, INITIAL_DEMO_TRADES.filter((t) => t.date === tradeDate))]
  ];
  const pdfsByDate = {};
  for (const [docType, date, lines] of samples) {
    const name = `Sample_${docType}_${date}.pdf`;
    const storageKey = `${uid}/${name}`;
    const blob = new Blob([linesToPdf(jsPDF, lines)], { type: 'application/pdf' });
    await idb('pdfs', 'readwrite', (s) => s.put({ key: storageKey, name, blob }));
    (pdfsByDate[date] ||= []).push({ id: `demo-${docType}`, docId: `demo-${docType}`, status: 'PARSED', storageKey, name, date, docType });
  }

  await idb('workspaces', 'readwrite', (s) =>
    s.put({
      uid,
      trades: INITIAL_DEMO_TRADES,
      marketPrices: DEMO_MARKET_PRICES,
      statementSnapshots: DEMO_STATEMENT_SNAPSHOTS,
      importedHashes: [],
      pdfsByDate,
      updatedAt: Date.now()
    })
  );
  const { password, ...profile } = DEMO_ACCOUNT;
  await idb('users', 'readwrite', (s) => s.put({ ...profile, demoVersion: DEMO_DATA_VERSION }));
}

let seeding = null;
// Creates the demo workspace on first use; force = true restores the original demo data
export function ensureDemoAccount(force = false) {
  seeding = (seeding || Promise.resolve()).catch(() => {}).then(() => seedDemo(force));
  return seeding;
}

// Ask the browser not to evict this site's storage automatically
export async function requestPersistentStorage() {
  try {
    if (APP_MODE === 'mobile' && navigator.storage?.persist) {
      return await navigator.storage.persist();
    }
  } catch {
    /* ignore */
  }
  return false;
}
