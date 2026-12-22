# DSE Multi-Brokerage Portfolio & Profit-Loss Tracker

One codebase, two versions:

| Version          | Where the data lives                                | Needs a server / PC? |
| ---------------- | --------------------------------------------------- | -------------------- |
| **PC**           | PostgreSQL + PDF files in `storage/pdfs/<user_id>/` | Yes (local server)   |
| **Mobile (PWA)** | The phone's browser database (IndexedDB)            | No, works offline    |

The mode is selected by `VITE_APP_MODE` (`.env.mobile` sets it to `mobile`). Storage code lives in `src/storage.js`.

---

## System architecture

```text
+----------------------------- React (Vite) frontend -----------------------------+
|  App.jsx          UI, state, calculations                                       |
|  pdfParser.js     PDF text -> trades, holdings, statement totals                |
|  commission.js    Detects each broker's commission rate                         |
|  sectors.js       Symbol -> sector mapping                                      |
|  ShareDetailGraph.jsx (lazy-loaded)      demoData.js (demo account)             |
+-----------------------------------+-------------------------------------------+---+
                                    |                                           |
                     src/storage.js (adapter, chosen by VITE_APP_MODE)
                                    |                                           |
        +---------------------------v--------+               +------------------v-----------+
        | PC build                           |               | Mobile build                 |
        | Express API on 127.0.0.1:5000      |               | IndexedDB in the phone's     |
        | PostgreSQL + PDFs on local disk    |               | browser                      |
        +------------------------------------+               | Service Worker for offline   |
                                                             | No server, no PC needed      |
                                                             +------------------------------+
```

---

## 1) PC version

Requirements: Node.js 18+, PostgreSQL running on `localhost:5432`.

1. Create the database:
   ```sql
   CREATE DATABASE dse_tracker;
   ```
2. Set your PostgreSQL password in `server/index.js`, or use the `PGPASSWORD` environment variable. Tables are created automatically on first start.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start both parts in two terminals:
   ```bash
   npm run server   # API and PDF storage on http://localhost:5000
   npm run dev      # Vite frontend
   ```

Optional server environment variables: `PGUSER`, `PGHOST`, `PGDATABASE`, `PGPASSWORD`, `PGPORT`, `PORT`, `ALLOWED_ORIGINS`.

## 2) Mobile version (free, no PC needed)

**Option A: GitHub Pages (easiest)**

1. Push the project to GitHub (branch `main`).
2. Repository -> Settings -> Pages -> **Source: GitHub Actions**.
3. `.github/workflows/deploy-mobile.yml` builds and deploys it automatically.
4. Open the link in Chrome on your phone -> menu -> **Add to Home screen / Install app**
   (iPhone: Safari -> Share -> **Add to Home Screen**).

**Option B: build it yourself**
Run `npm run build:mobile` to create `dist-mobile/`. Upload that folder to any static host (Netlify, Cloudflare Pages, etc.).

To try the mobile version on your PC, run `npm run dev:mobile`.

### Mobile data rules

- All data and PDFs stay **only in that browser on that phone**. Nothing syncs to other devices.
- Clearing site data or uninstalling the app **deletes the data**.
- Use the **Backup** button in the header to download all your data (trades, statements, PDFs) as one JSON file. Use **Restore** to load it back on the same phone or a new one. Restoring replaces the current data of the signed-in account.
- Open the app online once. After that it works offline.

## Features

- Upload Portfolio Statement and Trade Confirmation PDFs. They are parsed in the browser.
- Any company can be bought or sold. Instruments are read from the PDFs, including names wrapped over two lines.
- Brokerage commission is detected automatically from the commissions printed on your trade PDFs (for example 0.25%, 0.30%, 0.40%). Nothing is hard-coded per broker. 0.40% is only the fallback before any trade is uploaded.
- Full share table with average buy, market price, buy cost, market value, commission, profit/loss, and a graph per share. The header and company column stay visible while scrolling, and the TOTAL row is sticky.
- KPI cards for deposit, cash balance, buying cost, net gain/loss, and cash dividend receivable. They follow the selected date (as-of view).
- Current vs sold-out shares, and sector filters.
- Per-day trading and buying/selling summary with custom date ranges.
- Demo account (browser only): `tanvir@lankabangla.demo` / `password123`.

## Security

### Password storage
- **PC server:** passwords are hashed with **scrypt** (Node's built-in, salted, 64-byte key). Plain-text passwords from older versions are upgraded to a hash on the next successful login.
- **Mobile:** passwords are hashed with **PBKDF2-SHA256** (150,000 iterations, random 16-byte salt) in the browser's Web Crypto API.
- Passwords are never stored or logged in readable form.

### Sessions and access control (PC server)
- Login returns a random 256-bit token. Only its **SHA-256 hash** is stored in the database.
- Sessions last 30 days. Signing out deletes the session immediately.
- Every data request must include `Authorization: Bearer <token>`. Requests without a valid token get `401`.
- A token can only read or write the account it belongs to. Asking for another user's data returns `403`.

### Uploads and files
- Only `application/pdf` files with a `.pdf` extension are accepted, up to **25 MB** per file.
- Files are saved under random UUID names in `storage/pdfs/<user_id>/`. Their links cannot be guessed, and directory listing is disabled.
- Mobile backup restore checks each embedded file for the `%PDF-` header before it is saved.

### Network and browser protection
- The PC server listens on **`127.0.0.1` only**, so other devices on your network cannot reach it.
- CORS accepts only the allow-listed origins.
- Responses include `X-Content-Type-Options: nosniff` and `Referrer-Policy: no-referrer`.
- Production builds include a **Content-Security-Policy** that limits scripts, styles, connections, and frames to trusted sources.
- PDF links are restricted to `http(s)` and `blob:` URLs.

### Abuse protection
- Login and sign-up are rate limited per IP address: 30 attempts per 15 minutes.
- Request bodies are size-limited, and invalid input is rejected with generic error messages.

### Data safety
- The app never pushes data to the server before it has loaded the saved workspace. This prevents an empty workspace from overwriting real data if the server is down.

### Limits to know about
- The PC server uses plain HTTP because it is meant for localhost. If you expose it on the internet, put it behind HTTPS and use a stronger session store.
- Mobile data is only as safe as the phone and the browser. Keep backup files private.
## Project structure

```text
src/App.jsx                  entry: picks AuthScreen or Dashboard
src/hooks/                   state and logic (usePortfolioApp composes the groups)
src/components/              UI sections (header, KPI cards, calendar, tables, dividend modal ...)
src/utils/                   pure logic: portfolioCalc.js, tradingCalendar.js, format, validation
src/pdfParser.js             PDF reading and validation (runs in the browser)
src/storage.js               PC (PostgreSQL API) or mobile (IndexedDB) storage adapter
server/index.js              Express API for the PC version
tests/                       unit and regression tests (npm test)
docs/                        SYSTEM_DESIGN.md, TEST_REPORT.md, CLOUD_ARCHITECTURE_v1.1.0.md
```

## Testing

```bash
npm test        # runs the unit and regression tests (Vitest)
```

See `docs/TEST_REPORT.md` for what was tested and what is still untested.

## Troubleshooting (PC version)

- **"Cannot reach the local server" / `NetworkError when attempting to fetch resource`** on the login page: the API server is not reachable.
  1. Start it with `npm run server` and keep that terminal open. You should see `Local PostgreSQL & PDF Storage Server running`.
  2. Make sure PostgreSQL is running and the `dse_tracker` database exists (see setup above).
  3. If the server prints a PostgreSQL error, fix the password in `server/index.js` (or set `PGPASSWORD`).
  4. The PC build only works together with a local server. A public deployment (for example on Vercel) cannot reach a server on your PC, so host the **mobile build** there instead (`npm run build:mobile`, output folder `dist-mobile`).

## Changelog

### 1.0.2
- **Calendar:** trading days are calculated per month (Friday and Saturday are closed); trade days, portfolio-upload days and days without activity are shown with separate markers. A portfolio upload is no longer treated as a trade.
- **Statement values:** Active Share Buying Cost and Market Value show the official PDF totals exactly as stored (labelled "Official PDF value"). When trades exist after the statement, or a search filter is active, values are labelled as calculated. A warning appears if the holdings rows read from the PDF do not add up to the official total.
- **Dividends:** "+N more" opens a dialog listing every dividend share with holding, record date, payment date and amount.
- **PDFs:** documents get a stable `docId` and `contentHash`; trades keep a `sourceDocId`. A PDF that looks like a brokerage document but cannot be read is **kept for review** ("Needs review") instead of being lost. Share names wrapped over two lines and share names with digits are read correctly.
- **Code:** `App.jsx` is split into hooks, components and pure utility modules (screens verified identical before and after the split). Added unit and regression tests.
- **Docs:** `docs/SYSTEM_DESIGN.md`, `docs/TEST_REPORT.md`, `docs/CLOUD_ARCHITECTURE_v1.1.0.md`.
- **Demo data:** all demo trades fall on Sunday to Thursday.
- **Calendar with "Pin top" off:** the calendar is no longer covered by the Per-Day Trading section.
- **New trade note layout:** the BRAC EPL note without an "Accrued Interest" column and with `Trading Date : From: 06-Dec-2026 To: ...` is now read (buy and sell rows, date, balances).
- **Same-day statements:** a trade on the statement's own date is treated as "after the statement" only when the printed balances prove it (statement ledger = note opening balance). Cash and holdings then follow the note (for example closing balance 441.13).
- **Realized profit:** a share bought before the first trade note and sold later now uses the statement's cost, not the sell price (this used to show a sale profit as a loss).
- **Needs review:** uploading a file again after it can be read replaces its "Needs review" entry.

### 1.0.1
- Fixed: the calendar is no longer covered by the table header (the table now has its own stacking layer).
- Fixed: PC login could fail with a network error when the browser resolved `localhost` to IPv6 or Vite ran on a port other than 5173. The server now listens on IPv4 and IPv6 loopback and accepts any local port.
- Improved: a clear message is shown when the local server cannot be reached.
- Improved: PDF record IDs are generated with `crypto.randomUUID()` instead of `Math.random()`.
