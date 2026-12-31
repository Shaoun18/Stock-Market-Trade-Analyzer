# Test Report

## v1.1.0

Environment: headless Chromium (Playwright), Vitest. The PC server code is unchanged in this release.

| Check | Result |
|---|---|
| Unit tests (`npm test`) | 58 passed, 0 failed |
| Production dependency audit (`npm audit --omit=dev`, after adding the PDF libraries) | 0 vulnerabilities |
| PDF export, Last 1 Month and a custom range with "Sold Shares" | files downloaded; period, filter, investor and share rows verified by reading the PDF text |
| CSV export, template download, import | 1 new row imported, 1 duplicate skipped, 1 invalid date reported; the trade survived a reload |
| Calendar markers | profit and loss days shown in Total mode; Daily change mode compares with the previous statement |
| PC mode (server with an in-memory database): CSV import, PDF export, log out and in | imported trade persisted; PDF contained it |
| Real PostgreSQL | **not tested** |
| Real phone | **not tested** |

## v1.0.2

Date of test run: December 2026. Environment: headless Chromium driven by Playwright, Node.js, Vitest 2, and an **in-memory PostgreSQL emulator (pg-mem)** for the API tests. A real PostgreSQL server was not available in the test environment, so database behaviour under real load is **not verified**.

## 1. Summary

| Area | Result |
|---|---|
| Unit and regression tests (`npm test`) | 47 passed, 0 failed |
| App split (`App.jsx` into modules) | 12 of 12 screens identical to the pre-split build (DOM snapshot comparison) |
| PC flow end to end (sign-up, 3 uploads, log out and in, PDFs served) | passed |
| Mobile flow (IndexedDB, backup and restore) | passed (backup and restore were tested in v1.0.0) |
| Official statement values vs the real BRAC EPL PDF | exact match |
| Responsive layout (desktop, tablet, phone) | no horizontal page overflow, calendar stays inside the screen |
| Real phone or real PostgreSQL | **not tested** |

## 2. Feature checks

| Feature | How it was tested | Result |
|---|---|---|
| PDF upload, storage, retrieval, display | Real Portfolio Statement and Trade Confirmation uploaded in the PC and mobile builds; files found on disk (PC) or in IndexedDB (mobile); served PDF returned HTTP 200 `application/pdf` | pass |
| User to PDF association | API: user B's token reading user A's workspace returned 403; PDF files are stored under the owner's folder | pass. PDF links themselves are unguessable but not access-controlled (see design doc) |
| Summary values | Real statement (29 Nov 2026): cost 11,368.59, market value 11,154.00, net -214.10, cash 41.90, all as printed in the PDF | pass |
| Dividend modal | Account with three dividends: the "+1 more" button opens a dialog listing all three with record date, payment date, holding and amount; Escape closes it | pass |
| Calendar | Unit tests for trading-day counts (Nov 2026 = 22, Dec 2026 = 23, Feb 2027 = 20); trade, portfolio-upload and no-activity days classified separately; Friday and Saturday shown as closed | pass |
| Alternative PDFs | Real Trade Confirmation with a wrapped name (JAMUNABAN K) now imported; an unsupported layout and a weak-context PDF were kept with "Needs review"; a duplicate was not stored twice; an unrelated PDF was rejected | pass |
| API behaviour | 401 without a token, 403 for another user, 400 for a bad payload or a non-PDF file, 429 after repeated failed logins, token invalid after sign-out | pass |

## 3. Bugs found and fixed

| # | Bug | Cause | Fix |
|---|---|---|---|
| 1 | Calendar showed a static "22 Days" | it counted **all** marked dates of all months | dynamic trading-day count per month (Sun to Thu) |
| 2 | Calendar covered by the table header (v1.0.1) | table header stacking level beat the popover | table isolated in its own stacking context |
| 3 | Cost card differed from the PDF by 0.01 or more | the app summed rounded rows | the printed statement total is displayed as stored; calculated values are labelled as such |
| 4 | Cost card could differ when a holdings row was not parsed | totals were only accepted if rows matched | totals validated by themselves (cost + unrealized = market value); a warning appears when rows do not add up |
| 5 | Trade PDF rejected when the share name wrapped onto two lines | parser expected one word | generic pattern re-joins wrapped names |
| 6 | Unreadable PDFs were dropped silently | error path only showed a message | original file kept with `NEEDS_REVIEW` and a reason |
| 7 | Portfolio rows with digits or dashes in the share name were skipped | letters-only pattern | broader symbol pattern |
| 8 | Demo trades on Fridays and Saturdays | demo data ignored the trading week | demo dates moved to Sunday to Thursday |
| 9 | A generator slip while splitting the file (the `X` icon import went missing) | found by the DOM comparison before release | fixed, comparison re-run |
| 10 | With "Pin top" off, the Per-Day Trading section covered the calendar | the top block lost its stacking layer when it was not sticky | the block is always positioned with its own layer; verified with Pin top on and off (0 of 81 test points covered) |
| 11 | The 06-Dec-2026 BRAC EPL trade note was not read and went to "Needs review" | the row pattern required an "Accrued Interest" column, and the trading date was printed as a From/To range | optional accrued column, From/To date; the real file now gives BXPHARMA buy 3 @ 142.60 and ASIAPACINS sell 10 @ 48.10 |
| 12 | A share known only from the statement, then sold, showed its sale profit as a loss (-3.84 instead of +38.32) | with no recorded buy, the cost was guessed from the sell price | the statement's own cost (average-cost pool) is used |
| 13 | Cash did not match the note's closing balance on the statement date | the statement's date was assumed to include that day's trades | decided by the printed balances (ledger = opening balance means "before"); cash 441.13 as printed |
| 14 | A file kept for review stayed as "Needs review" after it became readable | no replacement rule | re-uploading replaces the old entry |

## 4. Performance measurements (headless Chromium, one machine)

| Measurement | Result |
|---|---|
| First JavaScript bundle | about 262 KB (parser about 372 KB and the PDF worker about 2.2 MB load only when a PDF is uploaded) |
| Login screen ready | 0.21 to 0.27 s |
| 2-page Portfolio Statement: upload to values on screen | about 1.0 s |
| 1-page Trade Confirmation: upload to row on screen | about 1.0 s |
| 150-page synthetic PDF (146 KB): upload to row on screen | about 1.4 s |
| Two unreadable PDFs kept for review | about 0.9 s |
| API: 25 simultaneous logins | total 1.4 s, p50 0.9 s, p95 1.4 s (scrypt hashing is the cost) |
| API: 40 simultaneous save+load pairs with 2,000 trades each | total 1.9 s, save p50 1.0 s, p95 1.6 s, 0 failures or mismatches (emulated database) |

Not measured: very large (tens of MB) or scanned PDFs, thousands of rows rendered in the tables, real PostgreSQL latency, mobile devices on slow networks.

## 5. Responsive checks

| Screen | Page overflow | Calendar inside screen |
|---|---|---|
| Desktop 1440x900 | none | yes |
| Tablet 820x1100 | none | yes |
| Phone 390x844 | none | yes |

The phone layout was reviewed visually. The calendar footer text wraps correctly; the calendar popup scrolls inside itself when taller than the screen.

## 6. Regression tests added (`tests/`)

- `tradingCalendar.test.js`: trading-day counts, activity classification, month summary.
- `portfolioSummary.test.js`: official PDF values shown exactly, rounding mismatch, missing rows warning, calculated mode after later trades, search filter, older statements.
- `pdfRows.test.js`: wrapped share names, buy and sell rows, missing commission, unsupported text, official totals.
- `commission.test.js`: automatic rate detection for several broker rates.
- `sectors.test.js`: sector dictionary and inference from statement amounts.

These tests were written for the fixed behaviour. They were not executed against the old code (bug 12 was seen in the browser before the fix: -3.84).

Additional files: `snapshotRules.test.js` (same-day rule) and `realizedProfit.test.js` (statement-held shares sold later).

Known small difference: the Per-Day tab shows the sale result of that note as +38.28 (it rounds the statement's average cost to 44.08), the share table shows +38.32 (exact statement cost). The difference is 4 paisa.

## 7. Still to test

- A real PostgreSQL instance with real data volume.
- Installing and using the PWA on a real phone, including offline use.
- PDFs from other brokerages (only BRAC EPL documents were available). The specific problematic PDF mentioned in the requirements was **not supplied**, so that case is covered only by the real wrapped-name document and synthetic files.
- Concurrent use from two devices (not supported by the current whole-workspace save).
