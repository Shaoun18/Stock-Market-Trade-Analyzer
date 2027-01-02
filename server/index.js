import express from 'express';
import cors from 'cors';
import multer from 'multer';
import pg from 'pg';
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { promisify } from 'util';
import { fileURLToPath } from 'url';

const scrypt = promisify(crypto.scrypt);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.join(__dirname, '..');
const PDF_STORAGE_DIR = path.join(ROOT_DIR, 'storage', 'pdfs');

const PORT = Number(process.env.PORT || 5000);
const PUBLIC_URL = process.env.PUBLIC_URL || `http://localhost:${PORT}`;
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;  // 30 days

// Create the local PDF folder on first start
fs.mkdirSync(PDF_STORAGE_DIR, { recursive: true });

const { Pool } = pg;
const pool = new Pool({
  user: process.env.PGUSER || 'postgres',
  host: process.env.PGHOST || 'localhost',
  database: process.env.PGDATABASE || 'dse_tracker',
  password: process.env.PGPASSWORD || 'YOUR_POSTGRES_PASSWORD', // <-- set your PostgreSQL password (or use the PGPASSWORD env var)
  port: Number(process.env.PGPORT || 5432),
});

/* ------------------------------ Database ------------------------------ */

// Create tables / columns if they do not exist yet (safe to run on every start)
async function initDb() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS users (
      uid TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      client_code TEXT,
      bo_id TEXT,
      brokerage TEXT,
      email TEXT UNIQUE NOT NULL,
      password TEXT NOT NULL DEFAULT '',
      password_hash TEXT,
      deposit_amount NUMERIC DEFAULT 0,
      created_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query('ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT');
  await pool.query(`
    CREATE TABLE IF NOT EXISTS workspaces (
      uid TEXT PRIMARY KEY,
      trades JSONB DEFAULT '[]'::jsonb,
      market_prices JSONB DEFAULT '{}'::jsonb,
      statement_snapshots JSONB DEFAULT '{}'::jsonb,
      imported_hashes JSONB DEFAULT '[]'::jsonb,
      pdfs_by_date JSONB DEFAULT '{}'::jsonb,
      updated_at TIMESTAMPTZ DEFAULT NOW()
    )
  `);
  await pool.query(`
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      uid TEXT NOT NULL,
      expires_at TIMESTAMPTZ NOT NULL
    )
  `);
  await pool.query('DELETE FROM sessions WHERE expires_at < NOW()');
}

/* ------------------------------ Security ------------------------------ */

// Password hashing with scrypt (built into Node, salted, constant-time compare)
async function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${derived.toString('hex')}`;
}

async function verifyPassword(password, stored) {
  const [scheme, salt, hash] = String(stored || '').split('$');
  if (scheme !== 'scrypt' || !salt || !hash) return false;
  const derived = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return expected.length === derived.length && crypto.timingSafeEqual(expected, derived);
}

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

// Session tokens are random; only their SHA-256 hash is stored in the database
async function issueToken(uid) {
  const token = crypto.randomBytes(32).toString('hex');
  await pool.query('INSERT INTO sessions (token_hash, uid, expires_at) VALUES ($1, $2, $3)', [
    sha256(token),
    uid,
    new Date(Date.now() + SESSION_TTL_MS),
  ]);
  return token;
}

// Authentication middleware: the token must belong to the uid in the URL
async function requireAuth(req, res, next) {
  try {
    const header = req.get('authorization') || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : '';
    if (!token) return res.status(401).json({ error: 'Authentication required.' });
    const result = await pool.query(
      'SELECT uid FROM sessions WHERE token_hash = $1 AND expires_at > NOW()',
      [sha256(token)]
    );
    if (result.rows.length === 0) return res.status(401).json({ error: 'Session expired. Please sign in again.' });
    if (req.params.uid && req.params.uid !== result.rows[0].uid) {
      return res.status(403).json({ error: 'Access denied.' });
    }
    req.uid = result.rows[0].uid;
    next();
  } catch (err) {
    console.error('Auth error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
}

// Minimal in-memory rate limiter for login / sign-up attempts
const attempts = new Map();
function authRateLimit(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const entry = attempts.get(key);
  if (!entry || entry.resetAt < now) {
    attempts.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return next();
  }
  entry.count += 1;
  if (entry.count > 30) {
    return res.status(429).json({ error: 'Too many attempts. Please try again in 15 minutes.' });
  }
  next();
}

const isNonEmptyString = (v, max = 200) => typeof v === 'string' && v.trim().length > 0 && v.length <= max;
const safeUidDir = (uid) => String(uid).replace(/[^a-zA-Z0-9_-]/g, '_');

/* ------------------------------- Express ------------------------------ */

const app = express();
app.disable('x-powered-by');

// Any local origin (any port) is allowed, so Vite can use 5173, 5174, ... without breaking login
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/;

const allowedOrigins = new Set(
  [
    'http://localhost:5173',
    'http://127.0.0.1:5173',
    'http://localhost:4173',
    'http://127.0.0.1:4173',
    ...(process.env.ALLOWED_ORIGINS ? process.env.ALLOWED_ORIGINS.split(',') : []),
  ].map((o) => o.trim())
);

app.use(
  cors({
    origin: (origin, cb) => cb(null, !origin || LOCAL_ORIGIN.test(origin) || allowedOrigins.has(origin)),
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  next();
});
app.use(express.json({ limit: '10mb' }));

// Serve stored PDFs. File names are random UUIDs, so links cannot be guessed; directory listing is disabled.
app.use(
  '/local-pdfs',
  express.static(PDF_STORAGE_DIR, {
    index: false,
    dotfiles: 'deny',
    setHeaders: (res) => res.setHeader('Content-Disposition', 'inline'),
  })
);

// Store uploaded PDFs on the PC's disk (PDF only, random file name, 25 MB limit)
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const userDir = path.join(PDF_STORAGE_DIR, safeUidDir(req.uid));
    fs.mkdirSync(userDir, { recursive: true });
    cb(null, userDir);
  },
  filename: (req, file, cb) => cb(null, `${crypto.randomUUID()}.pdf`),
});
const upload = multer({
  storage,
  limits: { fileSize: 25 * 1024 * 1024, files: 1 },
  fileFilter: (req, file, cb) => {
    const ok = file.mimetype === 'application/pdf' && /\.pdf$/i.test(file.originalname);
    cb(ok ? null : new Error('Only PDF files are allowed.'), ok);
  },
});

/* -------------------------------- Routes ------------------------------ */

// 1. Sign up
app.post('/api/auth/signup', authRateLimit, async (req, res) => {
  const { name, clientCode, boId, brokerage, email, password } = req.body || {};
  if (
    !isNonEmptyString(name) ||
    !isNonEmptyString(clientCode, 40) ||
    !isNonEmptyString(email, 200) ||
    !/^\d{16}$/.test(String(boId || '')) ||
    !/^\S+@\S+\.\S+$/.test(email) ||
    typeof password !== 'string' ||
    password.length < 8 ||
    password.length > 200
  ) {
    return res.status(400).json({ error: 'Please fill in all fields correctly.' });
  }
  try {
    const existing = await pool.query('SELECT uid FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'এই ইমেইল দিয়ে ইতিমধ্যে অ্যাকাউন্ট খোলা আছে।' });
    }
    const uid = 'user-' + crypto.randomUUID();
    await pool.query(
      `INSERT INTO users (uid, name, client_code, bo_id, brokerage, email, password, password_hash, deposit_amount)
       VALUES ($1, $2, $3, $4, $5, $6, '', $7, 0)`,
      [uid, name.trim(), clientCode.trim().toUpperCase(), String(boId || ''), String(brokerage || ''), email.trim().toLowerCase(), await hashPassword(password)]
    );
    await pool.query('INSERT INTO workspaces (uid) VALUES ($1)', [uid]);

    res.json({
      uid,
      name: name.trim(),
      clientCode: clientCode.trim().toUpperCase(),
      boId: String(boId || ''),
      brokerage: String(brokerage || ''),
      email: email.trim().toLowerCase(),
      depositAmount: 0,
      token: await issueToken(uid),
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

// 2. Sign in (legacy plain-text passwords are upgraded to scrypt hashes on first login)
app.post('/api/auth/signin', authRateLimit, async (req, res) => {
  const { email, password } = req.body || {};
  if (!isNonEmptyString(email) || typeof password !== 'string' || password.length > 200) {
    return res.status(400).json({ error: 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।' });
  }
  try {
    const result = await pool.query('SELECT * FROM users WHERE LOWER(email) = LOWER($1)', [email]);
    const u = result.rows[0];
    let valid = false;
    if (u) {
      if (u.password_hash) {
        valid = await verifyPassword(password, u.password_hash);
      } else if (u.password) {
        valid = u.password.length === password.length &&
          crypto.timingSafeEqual(Buffer.from(u.password), Buffer.from(password));
        if (valid) {
          await pool.query("UPDATE users SET password_hash = $1, password = '' WHERE uid = $2", [
            await hashPassword(password),
            u.uid,
          ]);
        }
      }
    }
    if (!valid) return res.status(401).json({ error: 'ইমেইল অথবা পাসওয়ার্ড সঠিক নয়।' });

    res.json({
      uid: u.uid,
      name: u.name,
      clientCode: u.client_code,
      boId: u.bo_id,
      brokerage: u.brokerage,
      email: u.email,
      depositAmount: Number(u.deposit_amount || 0),
      token: await issueToken(u.uid),
    });
  } catch (err) {
    console.error('Signin error:', err);
    res.status(500).json({ error: 'Server error. Please try again.' });
  }
});

// 3. Sign out (invalidates the current session token)
app.post('/api/auth/signout', async (req, res) => {
  const header = req.get('authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : '';
  if (token) await pool.query('DELETE FROM sessions WHERE token_hash = $1', [sha256(token)]).catch(() => {});
  res.json({ success: true });
});

// 4. Load the user's workspace (trades, prices, snapshots, PDF list)
app.get('/api/workspace/:uid', requireAuth, async (req, res) => {
  try {
    const ws = await pool.query('SELECT * FROM workspaces WHERE uid = $1', [req.uid]);
    if (ws.rows.length === 0) {
      return res.json({ trades: [], marketPrices: {}, statementSnapshots: {}, importedHashes: [], pdfsByDate: {} });
    }
    const row = ws.rows[0];
    res.json({
      trades: row.trades || [],
      marketPrices: row.market_prices || {},
      statementSnapshots: row.statement_snapshots || {},
      importedHashes: row.imported_hashes || [],
      pdfsByDate: row.pdfs_by_date || {},
    });
  } catch (err) {
    console.error('Workspace load error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// 5. Upload a PDF to the PC's disk
app.post('/api/upload-pdf/:uid', requireAuth, (req, res) => {
  upload.single('pdf')(req, res, (err) => {
    if (err) return res.status(400).json({ error: err.message || 'Upload failed.' });
    if (!req.file) return res.status(400).json({ error: 'No PDF uploaded.' });
    res.json({ url: `${PUBLIC_URL}/local-pdfs/${safeUidDir(req.uid)}/${req.file.filename}` });
  });
});

// 6. Save trades, balance and PDF metadata to PostgreSQL
app.post('/api/workspace/:uid', requireAuth, async (req, res) => {
  const { profile, trades, marketPrices, statementSnapshots, importedHashes, pdfsByDate } = req.body || {};
  if (
    (trades !== undefined && !Array.isArray(trades)) ||
    (importedHashes !== undefined && !Array.isArray(importedHashes)) ||
    [marketPrices, statementSnapshots, pdfsByDate].some(
      (v) => v !== undefined && (v === null || typeof v !== 'object' || Array.isArray(v))
    )
  ) {
    return res.status(400).json({ error: 'Invalid workspace data.' });
  }
  try {
    if (profile && typeof profile.depositAmount === 'number' && Number.isFinite(profile.depositAmount)) {
      await pool.query('UPDATE users SET deposit_amount = $1 WHERE uid = $2', [profile.depositAmount, req.uid]);
    }
    await pool.query(
      `INSERT INTO workspaces (uid, trades, market_prices, statement_snapshots, imported_hashes, pdfs_by_date, updated_at)
       VALUES ($1, $2::jsonb, $3::jsonb, $4::jsonb, $5::jsonb, $6::jsonb, NOW())
       ON CONFLICT (uid) DO UPDATE SET
         trades = EXCLUDED.trades,
         market_prices = EXCLUDED.market_prices,
         statement_snapshots = EXCLUDED.statement_snapshots,
         imported_hashes = EXCLUDED.imported_hashes,
         pdfs_by_date = EXCLUDED.pdfs_by_date,
         updated_at = NOW()`,
      [
        req.uid,
        JSON.stringify(trades || []),
        JSON.stringify(marketPrices || {}),
        JSON.stringify(statementSnapshots || {}),
        JSON.stringify(importedHashes || []),
        JSON.stringify(pdfsByDate || {}),
      ]
    );
    res.json({ success: true });
  } catch (err) {
    console.error('Workspace save error:', err);
    res.status(500).json({ error: 'Server error.' });
  }
});

// Listen on the loopback interfaces only (IPv4 and, when available, IPv6), so "localhost" works on every system
function listenOn(host, optional) {
  return new Promise((resolve) => {
    const server = app.listen(PORT, host);
    server.once('listening', () => resolve(true));
    server.once('error', (err) => {
      if (optional) return resolve(false);
      console.error(`Cannot listen on ${host}:${PORT} - ${err.message}`);
      process.exit(1);
    });
  });
}

initDb()
  .then(async () => {
    await listenOn('127.0.0.1', false);
    await listenOn('::1', true);
    console.log(`✅ Local PostgreSQL & PDF Storage Server running at http://localhost:${PORT}`);
    console.log('📁 PDFs will be saved in:', PDF_STORAGE_DIR);
  })
  .catch((err) => {
    console.error('❌ PostgreSQL connection failed. Check that the "dse_tracker" database exists and the password is correct.');
    console.error(err.message);
    process.exit(1);
  });
