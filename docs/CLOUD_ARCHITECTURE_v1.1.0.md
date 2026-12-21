# v1.1.0 Plan: Free Cloud Hosting and Secure Migration

**Status: design only.** Nothing in this document is deployed or implemented in v1.0.2. Deploying needs your own cloud accounts, which cannot be created from this repository.

Provider limits below come from the vendors' official pages as read in December 2026. Free plans change. Re-check before you rely on any number.

## 1. Recommended architecture

```text
 Phone / tablet / PC browser
        |  HTTPS
        v
 Vercel (Hobby)  ---- static React build (mobile/PWA build or the new cloud build)
        |
        |  HTTPS + user JWT (no custom server)
        v
 Supabase (Free)
   - Auth        : email + password, JWT sessions
   - Postgres    : relational tables protected by Row Level Security (RLS)
   - Storage     : private bucket for PDFs, signed URLs only
 (Later, if storage grows) Cloudflare R2 for PDFs via a small Worker that issues signed URLs
```

Why this combination

- **No server to run and no local hassle.** The browser talks to Supabase directly; authorization is enforced **by the database** (RLS), not by frontend checks.
- **One free provider for data, login and files**, which keeps the moving parts small.
- **Escape hatch.** `src/storage.js` is already an adapter. A third adapter (`cloudStorage`) is a bounded change, and the data can leave Supabase with `pg_dump` plus a file export.
- **Why not Cloudflare Workers for the API?** The Workers free plan allows 10 ms CPU per request, which is not enough for password hashing. That would force a third-party login service anyway, so Supabase Auth is simpler.

## 2. Free-tier limits (verify before relying)

| Service                        | Free allowance                                                                                                                                                                                  | What it means here                                                                                        | Risk                                               |
| ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | -------------------------------------------------- |
| Vercel Hobby                   | 100 GB data transfer per month; **personal, non-commercial use only**; usage over the limit can pause the team                                                                            | a static app of about 0.3 MB uses very little                                                             | not allowed for a business or paid product         |
| Supabase Free                  | about 500 MB database, 1 GB file storage, 5 GB egress, 50,000 monthly active users, 2 active projects; **projects pause after 1 week of inactivity**; no managed backups on the free plan | about 1,000 users fit by data size; roughly 5,000 to 10,000 typical statement PDFs fit in 1 GB (estimate) | pausing after inactivity, no backups, plan changes |
| Cloudflare R2 (optional later) | 10 GB-month storage, 1 million writes, 10 million reads per month, **free egress**                                                                                                        | cheap overflow for PDFs                                                                                   | needs a Worker for signed URLs                     |
| Cloudflare Workers Free        | 100,000 requests per day, 10 ms CPU per request                                                                                                                                                 | fine for signing URLs, too small for hashing                                                              | CPU limit                                          |

Fallback plan if a free plan stops working: export with `pg_dump` and the storage download script, import into another Postgres host (for example Neon) or back into the local PC version, and switch the storage adapter.

## 3. Data model change (required for multi-device use)

Today each user's portfolio is **one JSON document that is overwritten on every save**. Two devices would overwrite each other. For the cloud, use real tables, all with `user_id uuid references auth.users` and an `updated_at` column:

`profiles`, `documents` (docId, content_hash, type, date, status, storage_path), `trades` (id, doc_id, ...), `statement_snapshots` (doc_id, totals, ledger, holdings JSON), `dividends`, `market_prices`.

- Primary keys keep today's deterministic ids (`trade.id`, `docId`), so repeated imports **upsert** instead of duplicating.
- RLS on every table: `using (user_id = auth.uid()) with check (user_id = auth.uid())`.
- Saves become small row-level upserts with an `updated_at` check, which allows safe edits from several devices.

## 4. Security checklist for the cloud (requirement 12)

| Requirement                                           | Plan                                                                                                                                                                                |
| ----------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Authentication and authorization on every private API | Supabase Auth JWT plus RLS on all tables and on `storage.objects` (folder name must equal `auth.uid()`)                                                                         |
| One user cannot read another's records or PDFs        | RLS policies; a test suite with two users must prove it before release                                                                                                              |
| Secure sessions                                       | short-lived JWT with refresh token; sign-out revokes                                                                                                                                |
| HTTPS                                                 | enforced by Vercel and Supabase                                                                                                                                                     |
| Server-side file validation                           | bucket restricted to `application/pdf`, size limit (for example 10 MB), plus RLS; the app also checks the `%PDF-` header                                                        |
| Unauthorized PDF access                               | private bucket; short-lived signed URLs only (this also removes today's "unguessable link" weakness)                                                                                |
| Safe queries and input validation                     | the client library uses parameterized requests; database `check` constraints for types and ranges                                                                                 |
| Rate limiting                                         | Supabase Auth built-in limits; optional Cloudflare rules in front of the domain                                                                                                     |
| Secrets                                               | only the public anon key is in the frontend; the `service_role` key lives only in a local environment variable for the one-time migration, never in source control or the browser |
| CORS                                                  | restrict allowed origins to the Vercel domain where the provider allows it; the real protection is RLS                                                                              |
| Logging without sensitive data                        | log ids and status codes only, never PDF contents or tokens                                                                                                                         |
| Backup and recovery                                   | weekly `pg_dump` and file export (scheduled job or manual), kept outside Supabase; test a restore once                                                                            |

## 5. Migrating existing local data (requirement 13)

A one-time command-line tool (`scripts/migrate-local-to-cloud.mjs`, to be written) with these rules:

1. **Read-only on local data.** It reads PostgreSQL and `storage/pdfs/`; it never changes or deletes them. The local copy stays until the cloud copy is verified.
2. **Backup first.** Refuse to start unless a fresh `pg_dump` exists.
3. **Dry run** by default: prints counts of users, trades, snapshots, documents, files.
4. **Idempotent.** Uses upsert on deterministic ids (`docId`, `trade.id`), so a retry after an error cannot create duplicates.
5. **Order:** create the cloud user, upload each PDF to `<auth.uid>/<docId>.pdf`, then write documents, snapshots, trades, dividends.
6. **Preserve history.** Dates, document ids, `sourceDocId` links and `NEEDS_REVIEW` entries are copied as they are.
7. **Verify.** Compare record counts and re-download every PDF and compare SHA-256 with the stored `contentHash`.
8. **Report.** Progress per user and per file, and a final summary with any failure listed. Exit code is non-zero on any mismatch.
9. **Passwords cannot be copied.** The local scrypt hashes are not compatible with the cloud login, so each user sets a password once when claiming the migrated account.

## 6. Work needed and decisions required

1. Create a Vercel account and a Supabase project (free). Share only the **project URL and the anon key**; never share the `service_role` key.
2. Confirm the app stays **personal and non-commercial** (Vercel Hobby). If not, use Cloudflare Pages or Netlify for the frontend.
3. Approve the table design in section 3.
4. Then build: cloud storage adapter and screens, RLS policies with automated two-user tests, migration tool, deployment, and the responsive and load tests listed in requirement 14.

Acceptance for v1.1.0 (from the requirements) can only be marked done after a real deployment is tested on desktop, tablet and phone.
