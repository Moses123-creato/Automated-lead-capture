# PLAN

Source of truth: `MASTER_PROMPT.md` + `agent.md`. This file tracks implemented status, build order and open work against the current repository. Current contracts and routes live in `README.md`; implemented UI rules live in `DESIGN_SYSTEM.md`. Last synced with the workspace: 2026-12-27.

## Current snapshot

| Day | Deliverable | Status | Current evidence |
| --- | --- | --- | --- |
| 1 | Reference repos, monorepo scaffold, PostgreSQL `pg.Pool`, migrations, JWT auth, dashboard shell | Done | `apps/api/src/auth/*`, `db/pool.ts`, `db/migrations/1766561000000_initial-schema.sql`, `apps/api/src/scripts/create-admin.ts` |
| 2 | Public form, submission API, dynamic validation, idempotent insert | Done | `/f/:campaignId`, `POST /api/public/campaigns/:id/leads`, `buildLeadSubmissionValidator`, `INSERT ... ON CONFLICT (client_uuid) DO NOTHING`, `tests/leads.test.ts` |
| 3 | QR generation linked to campaign form, Socket.IO after commit | Done | `qr_codes` migration + stored PNG/SVG, `lib/qr-codes.ts`, `routes/qr-codes.ts`, `/f/q/:token`, post-commit `lead:created`, `tests/realtime.test.ts`, `tests/qr-codes.test.ts` |
| 4 | Dashboard: live table, stats, search/filter, campaigns, analytics, QR codes | Done | Six sidebar workspaces (`/dashboard`, `/leads`, `/campaigns`, `/analytics`, `/qr`, `/export`) plus the campaign detail subroute (`/campaigns/[id]`), realtime subscriptions, loading skeletons, filters/search/date/QR attribution |
| 5 | Offline queue with IndexedDB outbox and replay | Done | Service worker source `apps/web/src/sw/public-sw.ts` (esbuild → `public/f/sw.js`) with shell cache, `lib/offline/db.ts`, `outbox.ts`, `sync-core.ts`, `sync.ts`, `channel.ts`, public form queued/needs-attention states. IndexedDB outbox is the durable PII store; Workbox Background Sync (`workbox-background-sync`) registers a best-effort wake-up trigger |
| 6 | ExcelJS export, scoring, rate limiting, structured logging | Partial | Styled full/filtered `.xlsx` export (`GET /api/leads/export` + `/dashboard/export`), per-IP rate limit, Pino request IDs, retry backoff done. **Lead scoring rules are not implemented** (`score` is nullable, UI shows Unscored) |
| 7 | Backups, crash safety, concurrent load proof, print assets, handoff | Partial | Pool tuning, graceful shutdown + `uncaughtException`/`unhandledRejection` handlers, 1,000-submission load test (500 concurrent), printable QR sheets, QR backfill script done. **No scheduled `pg_dump`/S3 backup, no process-manager config**, load test covers unique UUIDs only, handoff verification pending |

Legend: **Done**, **Partial**, **Open**.

## Completed

- [x] Verify and shallow-clone all 7 reference repos into `opensrc/` (git-ignored)
- [x] npm workspaces scaffold (web / api / db / shared), root configs, env template
- [x] `pg.Pool` module with explicit pool sizing, timeouts, idle error handling
- [x] PostgreSQL 16 Docker Compose + three SQL migrations applied
- [x] Admin auth: bcrypt hash, JWT login, `/me`, admin Socket.IO handshake, rate limit
- [x] Campaign creation with default 10-field schema **and** automatic stored `Main QR` in one transaction
- [x] Dynamic campaign form schema editing (add/remove/reorder/required/options) with live preview; schema changes never retro-apply to stored leads
- [x] Public form at `/f/:campaignId` and `/f/q/:token`; mobile-first shell, cached form definition, offline outbox, retry/backoff, needs-review state, success celebration
- [x] Public QR endpoint with active/paused handling and lead attribution through `qr_code_id`
- [x] QR Codes workspace: per-campaign current + history codes, stored artifact download, copy link, open form, print sheet / print current QRs, make current, pause/reactivate with server-enforced primary invariants
- [x] `qr:backfill` script creating `Main QR` for legacy campaigns lacking a QR
- [x] Dashboard workspaces: Overview, Leads, Campaigns, Campaign detail, Analytics, QR Codes, Export, with matching skeleton loading files
- [x] Realtime `lead:created` live updates to authenticated admins; socket auth, once-only delivery and QR attribution covered by tests
- [x] Leads filters/search/date range/score/status/QR source + pagination; overview/analytics snapshot cap 5,000 leads with truncation note
- [x] Export workbook: full or filtered, campaign-specific or merged form-field columns only, styled header, freeze pane, auto-filter, `qrCodeId` filter
- [x] API smoke/integration tests: `campaigns.test.ts`, `leads.test.ts`, `realtime.test.ts`, `qr-codes.test.ts`, `load.test.ts`
- [x] Local `.env` generated (git-ignored) with admin seeded
- [x] README / PLAN / DESIGN_SYSTEM synchronized to the implemented system

## Remaining / next

1. **Lead scoring rules** — product decision required before implementation (which fields/thresholds map to hot/warm/cold). Storage, filters and badges already support nullable scores; no rules should be invented in the UI.
2. **Scheduled backups** — add daily `pg_dump` to an S3-compatible bucket (document command, credentials handling and restore check). Not present in the repo yet.
3. **Process manager / crash restart** — process-level handlers and graceful shutdown exist in `apps/api/src/server.ts`; add deployment config (pm2 or systemd `Restart=on-failure`, or container equivalent) and document it.
4. **Load test duplicate mix** — current `load.test.ts` sends 1,000 unique UUIDs (two waves of 500 concurrent from one IP). Master prompt also asks for duplicate `client_uuid`s in the concurrent mix; sequential/idempotent and 50-concurrent-duplicate cases are covered in `leads.test.ts` / `realtime.test.ts`, but merging duplicates into the burst test is still open.
5. **Production env/error audit** — `PUBLIC_URL` is validated for production; complete the handoff audit (`npm run typecheck`, `npm run lint`, `npm run test`, `npm run build` plus browser smoke on desktop/mobile) and record results before handoff.
6. **Known implementation deviations to document/accept** — export builds the workbook in memory before sending rather than HTTP-streaming it; PDF export and third-party sync stay out of scope as specified.

## Working rules

- No ORM; no Prisma. Raw parameterized SQL only.
- Never copy code from `opensrc/`; consult only the mapped repo for the feature being built and state what informed it.
- Broadcast lead events only after the database insert succeeds.
- Every submission path must be idempotent on `client_uuid`.
- Vertical slices only; keep docs/contracts in sync with implemented behavior and do not fake unbuilt features in UI.
- Do not commit unless explicitly asked.
