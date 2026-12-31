# System Design (as implemented in v1.1.0)

This document describes what the repository actually does. Where something could not be verified it is marked **UNKNOWN** with what to inspect.

## 1. Overview

One React code base builds two products. `VITE_APP_MODE` selects the storage back end at build time (`src/storage.js`).

```text
+------------------------------ React 18 + Vite frontend ------------------------------+
| App.jsx (composition)  ->  hooks/usePortfolioApp.js  (state + logic, 9 hook groups)   |
|                        ->  components/*  (Auth screen, Dashboard, tabs, modals)        |
| utils/portfolioCalc.js (pure calculations)   utils/tradingCalendar.js                 |
| pdfParser.js (pdfjs)   commission.js   sectors.js   storage.js (adapter)              |
+----------------------+---------------------------------------+------------------------+
                       | PC build                              | Mobile build (PWA)
        +--------------v-------------+          +--------------v------------------+
        | Express API (127.0.0.1)    |          | IndexedDB "dse_tracker_mobile"  |
        | PostgreSQL + PDFs on disk  |          | Service worker (offline cache)  |
        +----------------------------+          +---------------------------------+
```

| Layer | PC version | Mobile version |
|---|---|---|
| Frontend | Vite build or dev server | Same code, `--mode mobile`, relative base path, service worker |
| API / backend | `server/index.js` (Express 4) | none |
| Database | PostgreSQL (`users`, `workspaces`, `sessions`) | IndexedDB stores `users`, `workspaces`, `pdfs` |
| PDF files | `storage/pdfs/<uid>/<uuid>.pdf` on the server's disk | PDF blobs in the IndexedDB `pdfs` store |
| Auth | scrypt password hash, bearer session token | PBKDF2 hash in the browser, local session |

## 2. Frontend responsibilities

- `src/App.jsx`: picks `AuthScreen` or `Dashboard`.
- `src/hooks/*`: all state and side effects, split into groups (`useAuthState`, `usePortfolioState`, `useViewState`, `useWorkspaceSync`, `useAuthActions`, `usePdfUpload`, `usePortfolioViews`, `usePortfolioCalculations`, `useSummaryCalculations`). `usePortfolioApp` runs them in a fixed order and returns one view-model object (`ctx`).
- `src/components/*`: presentation (header, KPI cards, controls and calendar, tab bar, full-share table, per-day and summary tabs, PDF side panel, dividend modal).
- `src/utils/portfolioCalc.js`: pure functions (holdings, summary, footer, breakdown). `src/utils/tradingCalendar.js`: trading-day and activity logic. Both are unit tested.
- `src/pdfParser.js`: reads PDFs in the browser with `pdfjs-dist`; pure helpers `extractTradeRows` and `extractOfficialTotals` are exported for tests.

Splitting `App.jsx` improves readability and testability. It does **not** by itself make the app faster. The measurable speed-ups in this code base come from lazy loading (`pdfParser`, the graph) and memoised calculations (see section 7).

## 3. Data model

PostgreSQL (created automatically by `initDb()` in `server/index.js`):

- `users(uid PK, name, client_code, bo_id, brokerage, email UNIQUE, password, password_hash, deposit_amount, created_at)`. `password` is only used by legacy rows and is blanked on first login.
- `workspaces(uid PK, trades JSONB, market_prices JSONB, statement_snapshots JSONB, imported_hashes JSONB, pdfs_by_date JSONB, updated_at)`: **one row per user holding the whole portfolio as JSON**.
- `sessions(token_hash PK, uid, expires_at)`.

There are no foreign keys and no secondary indexes (only primary keys and the unique email index).

Workspace JSON:

| Field | Shape |
|---|---|
| `trades[]` | `{id, date, type, instrument, group, qty, buyPrice, sellPrice, grossAmount, commission, netTotal, sourcePdf, sourceDocId?}` |
| `statementSnapshots[date]` | one Portfolio Statement per date: holdings, `statementTotalCost`, `statementTotalMarketValue`, ledger balance, dividends, sectors, `docId`, `contentHash`, `parseCheck` |
| `pdfsByDate[date][]` | `{id, docId, contentHash, status, docType, url, storageKey?, name, date, version?, reviewReason?}` |
| `importedHashes[]` | file hashes and document fingerprints used for duplicate detection |
| `marketPrices{symbol}` | latest prices from the newest statement |

## 4. PDF storage and identity

**Where files live**
- PC: `storage/pdfs/<uid>/<random-uuid>.pdf` on the machine running `npm run server` (local file system; not the database, not object storage). Served by `express.static` at `/local-pdfs/<uid>/<file>`.
- Mobile: IndexedDB database `dse_tracker_mobile`, object store `pdfs` (key `<uid>/<timestamp>_<name>`, value is the PDF `Blob`).
- Demo account: PDFs are not persisted.

**How files are linked to users and records**
- Per user: the folder name (PC) or key prefix (mobile) is the user id; the list of files is `workspaces.pdfs_by_date`.
- Per date: `pdfsByDate[date]` and `statementSnapshots[date]` use the document date as the key. There is no database foreign key.
- Per trade: `trade.sourcePdf` is the original file name (legacy) and `trade.sourceDocId` (new) points to the document's stable id.
- PC records store an absolute URL (`http://localhost:<PORT>/local-pdfs/...`). **Risk:** if the server address or port changes, old links break. The files are still on disk.

**IDs (what each one is for)**

| Id | Created | Purpose |
|---|---|---|
| `id` | random per upload (`<date>-<type>-<uuid>`) | UI selection key only (`selectedPdfId`, React keys). Verified: no stored record references it |
| `docId` | `doc-` + first 16 hex chars of the file's SHA-256 | **Stable internal document id**; same file gives the same id |
| `contentHash` | full SHA-256 of the file | content/version identifier, duplicate detection |
| `storageKey` / file name | UUID or timestamp name | physical object key |

Because the random `id` is not referenced by any user, trade, or snapshot, issuing a new random id never disconnects existing records. Older records receive a `docId` (defaulting to their existing `id`) when the workspace is loaded; nothing is deleted or renamed, so no migration script is needed. A re-issued statement for the same date adds a new entry with a higher `version`; the earlier entry stays in the list.

## 4a. Calculation rules worth knowing

- **Statement in effect:** for a selected date, the newest Portfolio Statement dated on or before it. Official totals (cost, market value, net gain, ledger) are shown as printed.
- **Trade after the statement:** a later date always counts. On the statement's own date a trade counts as "after" only when the printed balances prove it: the statement ledger equals the trade note's opening balance (`src/utils/snapshotRules.js`).
- **Cost of a sale:** average cost. For a share held at the statement date the pool starts from the statement's holding (cost and quantity) and follows later buys and sells; otherwise it uses the recorded buys.
- **Commission:** the printed commission of each trade; the rate is detected from those figures (`src/commission.js`) and only used when a figure is missing.

## 4b. Export, import and calendar markers (v1.1.0)

- **PDF export:** `utils/summaryReport.js` builds a report model from the same numbers shown on screen; `utils/pdfTemplates.js` draws it with jsPDF and autotable (loaded on demand). Everything happens in the browser.
- **CSV:** `utils/tradeCsv.js` (template, export, validation, de-duplication by date, type, symbol, quantity and price). Imported trades have `sourceDocId: 'csv-import'` and go through the normal workspace save.
- **Calendar markers:** `utils/dailyPnl.js` uses only the net gain printed on each day's Portfolio Statement.

## 5. Caching: what exists, where, and how it is invalidated

| Cache | Scope | Invalidation | Stale-data protection |
|---|---|---|---|
| Service worker `dse-tracker-v1` (`public/sw.js`, **mobile build only**) | app files | hashed `/assets/*` never change (cache-first); everything else is network-first and falls back to the cache offline | `index.html` is fetched from the network first, so a new deploy is picked up on the next online load |
| Browser HTTP cache for PDFs | PDF files | `express.static` default headers (`ETag`, `Cache-Control: public, max-age=0`), so the browser revalidates | file names are unique, so a PDF is never replaced in place |
| React `useMemo` | calculations in one tab | recomputed when their inputs change | derived from the single source of truth in `ctx` |
| Server data cache (Redis, in-memory) | none | not applicable | the server always reads PostgreSQL |

Known weakness: the service-worker cache name is fixed, so entries for removed hashed assets are never evicted. Bump `CACHE` in `public/sw.js` on releases to clean up.

## 6. Verification and security

- **Passwords:** scrypt (server), PBKDF2-SHA256 150k iterations (mobile).
- **Sessions (PC):** random 256-bit token; only its SHA-256 is stored; 30-day expiry; sign-out deletes it.
- **Authorization:** every `/api/workspace/:uid` and `/api/upload-pdf/:uid` call requires a token whose user equals `:uid` (403 otherwise).
- **Input validation:** sign-up fields, JSON shape of the workspace, PDF-only uploads (MIME and extension, 25 MB), 10 MB JSON body limit.
- **Abuse protection:** in-memory rate limit on sign-in and sign-up (30 per 15 minutes per IP).
- **Network:** server listens on 127.0.0.1 and ::1 only; CORS allows local origins and `ALLOWED_ORIGINS`; `nosniff` and `no-referrer` headers; production builds carry a Content-Security-Policy.
- **PDF content checks in the browser:** keyword and market-context check, row parsing, duplicate hash check. Documents that look like brokerage papers but cannot be read are **kept for review** (`status: NEEDS_REVIEW`); documents with no brokerage context are rejected.
- **Known gaps:** PDF links are unauthenticated "capability URLs" (unguessable but not access-controlled); session token is in `localStorage`; no HTTPS on the local server; the rate limiter is per process.

## 7. Performance

Measured values are in `docs/TEST_REPORT.md`. Design points:

- **Upload and parsing:** done in the browser with `pdfjs`; the parser (about 370 KB) and the PDF worker (about 2.2 MB) are loaded on demand, so the first page load is about 260 KB of JavaScript.
- **Database access:** one read per login and one write per change. Each write sends the **whole workspace** (all trades, snapshots, PDF metadata). This is simple and consistent but grows with history.
- **Rendering:** the main tables are not virtualised; large histories render all rows.
- **PDF display:** the browser's built-in viewer in an `<iframe>`. Some mobile browsers cannot render PDFs inline, so the mobile build offers an "open in new tab" link.

## 8. Bottlenecks, reliability and scalability risks

1. **Whole-document sync and last-write-wins.** Two devices or tabs editing the same account overwrite each other. This blocks multi-device use in v1.1.0 unless the data model changes.
2. **PDF links tied to one host** (see section 4).
3. **Login throughput:** scrypt runs on Node's thread pool (4 threads by default); 25 simultaneous logins took about 1.4 s in the load test.
4. **No backups on PC:** the user must back up PostgreSQL and `storage/pdfs` (the mobile build has the Backup button).
5. **No pagination or virtualisation** for very large trade histories.
6. **Parser templates:** the row parser is generic but still depends on a text layout of "BUY/SELL, quantity, rate, amount, commission, accrued, balance". Other layouts are kept for review instead of imported.
7. **Single process, in-memory rate limit** (resets on restart, not shared across instances).

## 9. Unknowns that need inspection

- Behaviour against a **real PostgreSQL** instance under load (tests used an in-memory emulator).
- Real-phone behaviour of the PWA (install, offline, storage eviction).
- The exact layout of other brokerages' PDFs (only BRAC EPL documents were available).
- The Vercel project's build settings (not in the repository).
