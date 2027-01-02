# Changelog

All notable changes to this project are listed here. Versions follow semantic versioning.

### 1.1.1

**Added**

- Demo account with one year (2026) of trades, weekly statements and two sample PDFs; sign in with the demo details shown on the login screen; "Reset demo".
- New PDF report: brokerage watermark and monogram, share movement ledger.
- CSV import accepts dates like 25-November-2026 and warns about selling more than held.
- Playwright tests and QA documents, shipped separately in the QA package.

**Fixed**

- Profit/loss now uses the weighted moving average cost.
- "Bought Shares" filter now applies to exports.
- Demo supports PDF upload, backup and restore in both versions.
- Filters reset on logout; server requires 8-character passwords and a 16-digit BO ID.
- Sector chips, share name lists and totals now follow the Current / Sold Out filter.
- Review fixes: old account list is no longer deleted, sample PDFs paginate, report notes no longer overlap, demo reset and session restore handle errors, search no longer resets the sector.
- CDBL BO statements get a clear message instead of being misread.

### 1.1.0

**Added**

- **Export (Buying & Selling Summary):** a PDF report for the range and filter on screen (investor details, totals, per-share table, commission, realized profit/loss, page numbers), and a CSV export of the same trades.
- **Import (Buying & Selling Summary):** import trades from CSV using a downloadable template. Every row is validated, you confirm before anything is saved, and trades that already exist are skipped.
- **Calendar profit/loss markers:** a green ▲ or red ▼ on each day that has a Portfolio Statement, with monthly counts. Switch between "Total" (the statement's total net gain/loss) and "Daily change" (compared with the previous statement).

**Changed**

- The warning shown when the share table does not add up to the statement total now also mentions trades that the statement does not include.

**Notes**

- Exported CSV text cells are protected against spreadsheet formula injection.
- The PDF libraries load only when you export.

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

### 1.0.1

- Fixed: the calendar is no longer covered by the table header (the table now has its own stacking layer).
- Fixed: PC login could fail with a network error when the browser resolved `localhost` to IPv6 or Vite ran on a port other than 5173. The server now listens on IPv4 and IPv6 loopback and accepts any local port.
- Improved: a clear message is shown when the local server cannot be reached.
- Improved: PDF record IDs are generated with `crypto.randomUUID()` instead of `Math.random()`.

### 1.0.0

- First release: PC version (PostgreSQL) and mobile version (PWA), PDF import, portfolio tables, KPI cards, backup and restore.
