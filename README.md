# DSE Multi-Brokerage Portfolio & Profit-Loss Tracker

One codebase, two versions:

| Version | Where the data lives | Needs a server / PC? |
|---|---|---|
| **PC** | PostgreSQL + PDF files in `storage/pdfs/<user_id>/` | Yes (local server) |
| **Mobile (PWA)** | The phone's browser database (IndexedDB) | No, works offline |

The mode is selected by `VITE_APP_MODE` (`.env.mobile` sets it to `mobile`). Storage code lives in `src/storage.js`.

---

## 1) PC version

Requirements: Node.js 18+, PostgreSQL running on `localhost:5432`.

1. Create the database:
   ```sql
   CREATE DATABASE dse_tracker;
   ```
2. Set your PostgreSQL password in `server/index.js` (or use the `PGPASSWORD` environment variable). Tables are created automatically on first start.
3. Install dependencies:
   ```bash
   npm install
   ```
4. Start both parts in two terminals:
   ```bash
   npm run server   # API + PDF storage on http://localhost:5000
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
`npm run build:mobile` creates `dist-mobile/`. Upload that folder to any static host (Netlify, Cloudflare Pages, etc.).

To try the mobile version on your PC: `npm run dev:mobile`.

### Mobile data rules
- All data and PDFs stay **only in that browser on that phone**. Nothing syncs to other devices.
- Clearing site data or uninstalling the app **deletes the data**.
- Use the **Backup** button (header) to download all your data (trades, statements, PDFs) as one JSON file, and **Restore** to load it back, on the same phone or a new one. Restoring replaces the current data of the signed-in account.
- Open the app online once; after that it works offline.

## Features
- Upload Portfolio Statement and Trade Confirmation PDFs (parsed in the browser). Any company can be bought or sold: instruments are read dynamically from the PDFs, including names wrapped over two lines.
- Brokerage commission is detected automatically from the commissions printed on your trade PDFs (0.25%, 0.30%, 0.40%, ...). Nothing is hard-coded per broker; 0.40% is only the fallback before any trade is uploaded.
- Full share table: average buy, market price, buy cost, market value, commission, profit/loss, graph per share; sticky header and company column; sticky TOTAL row.
- KPI cards: deposit, cash balance, buying cost, net gain/loss, cash dividend receivable. They follow the selected date (as-of view).
- Current vs sold-out shares and sector filters.
- Per-day trading and buying/selling summary with custom date ranges.
- Demo account (browser only): `tanvir@lankabangla.demo` / `password123`.

## Security notes (PC server)
- Passwords are hashed with scrypt; session tokens are required for every API call; each user can only access their own data.
- Only PDF uploads are accepted, stored under random file names; login attempts are rate limited.
- The server listens on `127.0.0.1` only, with a strict CORS allow-list.
- Production builds include a Content-Security-Policy.
- Mobile passwords are hashed with PBKDF2 (150k iterations).
