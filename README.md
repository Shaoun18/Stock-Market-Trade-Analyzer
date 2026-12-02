# DSE Multi-Brokerage Portfolio & Profit-Loss Tracker (v5.4 – PC + Mobile)

একই কোডবেজ, দুই ভার্সন:

| ভার্সন | ডাটা কোথায় থাকে | সার্ভার/পিসি লাগে? |
|---|---|---|
| **PC** | PostgreSQL + `storage/pdfs/<user_id>/` | হ্যাঁ (লোকাল সার্ভার) |
| **Mobile (PWA)** | ফোনের ব্রাউজার ডাটাবেস (IndexedDB) | না — ইন্টারনেট ছাড়াও চলে |

মোড ঠিক হয় `VITE_APP_MODE` দিয়ে (`.env.mobile` ফাইলে `mobile` সেট করা আছে)। কোড: `src/storage.js`।

---

## ১) PC ভার্সন
Requirements: Node.js 18+, PostgreSQL (localhost:5432)

1. `CREATE DATABASE dse_tracker;`
2. `server/index.js`-এ PostgreSQL পাসওয়ার্ড বসান (টেবিল নিজে তৈরি হবে)
3. `npm install`
4. দুই টার্মিনালে:
   ```bash
   npm run server   # http://localhost:5000
   npm run dev      # Vite frontend
   ```

## ২) Mobile ভার্সন (ফ্রি, পিসি ছাড়া)
**Option A — GitHub Pages (সবচেয়ে সহজ, সম্পূর্ণ ফ্রি)**
1. প্রজেক্ট GitHub-এ push করুন (branch: `main`)
2. Repo → Settings → Pages → **Source: GitHub Actions**
3. `.github/workflows/deploy-mobile.yml` নিজে বিল্ড ও ডিপ্লয় করবে
4. ফোনের Chrome-এ লিংক খুলুন → মেনু → **Add to Home screen / Install app**
   (iPhone: Safari → Share → **Add to Home Screen**)

**Option B — নিজে বিল্ড:** `npm run build:mobile` → `dist-mobile/` ফোল্ডারটি যেকোনো ফ্রি স্ট্যাটিক হোস্টে (Netlify, Cloudflare Pages ইত্যাদি) দিন।

**পিসিতে মোবাইল ভার্সন টেস্ট:** `npm run dev:mobile`

### মোবাইল ভার্সনের নিয়ম
- সব ডাটা ও PDF শুধু **ওই ফোনের ওই ব্রাউজারেই** থাকে। অন্য ফোন/পিসির সাথে সিঙ্ক হয় না।
- ব্রাউজারের "Clear site data / Clear storage" করলে বা অ্যাপ আনইনস্টল করলে **ডাটা মুছে যাবে**।
- প্রথমবার অনলাইনে খুলতে হবে; তারপর অফলাইনেও চলবে।
- PDF আপলোড করা হলে ফোনের ডাটাবেসে কপি হয়ে থাকে।

## Demo Login (ব্রাউজার-ওনলি)
- **Email:** `tanvir@lankabangla.demo`
- **Password:** `password123`

## v5.2 — কী কী নতুন
- Full Share table-এ নতুন কলাম: **Buy Cost (Qty × Avg Buy)**, **Market Value (Qty × Mkt Price)**, **Commission (Paid)** + নিচে **TOTAL** সারি
- নতুন কার্ড: **Account Balance (Cash)** — Portfolio Statement-এর Ledger Balance (+ Statement-এর পরের ট্রেডের হিসাব)
- **Current Shares / Sold Out** ফিল্টার ও শেয়ারের নামের তালিকা
- PDF-এর সাথে ০.০১ টাকার মিসম্যাচ ঠিক: Statement-এর নিজস্ব Total ব্যবহার হয়
- Statement-এর **পরের** Buy/Sell ট্রেড আর হারায় না (Statement + নতুন ট্রেড মিলিয়ে হিসাব)
- নতুন ইউজারে আগের ইউজারের "imported PDF" হ্যাশ আর জমা থাকে না
- Demo account-এর সব সংখ্যা এখন ১৮টি ট্রেড থেকে প্রোগ্রাম দিয়ে হিসাব করা (Holdings, Cash, Profit/Loss সব মিলে যায়)

## v5.3 — কী কী নতুন
- Sticky Table: কলামের হেডার, কোম্পানির নাম কলাম ও TOTAL সারি স্ক্রলের সময় আটকে থাকে (টেবিলের নিজস্ব স্ক্রলবার)। "📌 Top pinned" বাটনে উপরের অংশ আটকে রাখা/ছেড়ে দেওয়া যায়।
- **Cash Dividend Receivable** কার্ড (Portfolio PDF থেকে)
- **Sector ফিল্টার** (Bank, Pharma, Engineering…) — PDF-এর "Sector Wise Investment" টেবিল ও নিজস্ব তালিকা মিলিয়ে নির্ণয়
- Statement-এ ট্রেড কমিশনের বাইরে কাটা অন্যান্য চার্জ (যেমন ৳150) Buying & Selling Summary-তে দেখায়
- Demo account-এ Cash Dividend ও Sector ডাটা যোগ

## v5.4 — Security, performance and date-wise view
- **Date-wise KPI cards & table:** picking a date shows the portfolio as of that date (the Portfolio Statement in effect on that day + trades up to it). A "Historical view" badge appears for older dates.
- **Footer alignment fixed:** the TOTAL row now lines up under its columns; totals use the statement's own figures.
- **Security (PC server):** hashed passwords (scrypt; old plain-text passwords are upgraded on first login), session tokens on every API call, per-user access checks, PDF-only uploads with random file names, rate-limited login, strict CORS, server bound to 127.0.0.1, generic error messages.
- **Security (frontend):** Content-Security-Policy in production builds, PDF links restricted to http(s)/blob, mobile passwords hashed with PBKDF2.
- **Data safety:** the app no longer pushes data to the server if loading it failed (prevents overwriting your data with an empty workspace).
- **Performance:** the PDF parser and the graph load on demand; the first page load is ~4x smaller.
- All code comments are now in English.

Optional environment variables for the PC server: `PGUSER`, `PGHOST`, `PGDATABASE`, `PGPASSWORD`, `PGPORT`, `PORT`, `ALLOWED_ORIGINS`.
After updating from an older version, sign in once again (sessions are now token-based).
