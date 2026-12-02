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
  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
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

const mobileStorage = {
  async signOut() {},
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
export const loadWorkspace = impl.loadWorkspace;
export const saveWorkspace = impl.saveWorkspace;
export const savePdf = impl.savePdf;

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
