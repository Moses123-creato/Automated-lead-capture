# agent.md — Build Agent Instructions

Read this file in full before touching anything in `opensrc/`. It governs how the reference repos are used during this build.

---

## Mandatory skills

Before writing non-trivial code, load and apply both skills:

- `karpathy-guidelines` — think before coding, keep changes minimal, make surgical edits, and define verifiable success criteria before calling the work done.
- `code-simplification` — clarity first; no speculative abstractions, unnecessary nesting, or dead code introduced by the change.

These are the definition of done, not an optional final review. They apply any time the agent is building a feature, component, migration, or other implementation change in this project.

## Implementation rules

### Vertical slicing (mandatory)

Every build must be delivered as vertical slices. A slice is one complete, working path through every layer it needs — database migration/query, shared Zod validation, API route/service (plus Socket.IO event when the slice needs live updates), Next.js UI, navigation, and tests — finished and verified before the next slice starts.

- Build the foundation first: follow the established monorepo structure (`apps/web`, `apps/api`, `db`, `packages/shared`), existing patterns (raw parameterized SQL through `db/pool.ts`, Zod 4 schemas in `packages/shared`, centralized API errors, JWT admin middleware), and existing routes/components. Reuse before creating.
- Never build a whole layer across the system (all migrations, then all API routes, then all components) before a feature works end to end.
- Never pre-build schema, endpoints, permissions, or UI for features that are not part of the current slice. Do not fabricate links or placeholders for unbuilt work.
- Do not leave a slice half-done. Each slice must be runnable, reviewable, and tested with checks appropriate to the changed path — API/database integration or smoke tests, migration verification where applicable, and browser/UI verification for the flow — plus `npm run typecheck`, `npm run lint`, and `npm run build` (or the relevant workspace equivalents) before moving on.
- Keep scope to one coherent slice at a time so wrong assumptions surface early instead of compounding across the codebase.
- Horizontal (layer-by-layer) slicing is not allowed as the build approach. If a task seems to require it, stop and split it into vertical slices first, or ask the user.

---

## 1. Rules

1. **Reference only, never copy.** Nothing in `opensrc/` is to be copied, pasted, lightly renamed, or transpiled into the project. You may read a file in `opensrc/` to understand *how a problem was solved* (data flow, event sequence, schema shape, library choice), then write your own implementation from scratch in our stack (Next.js 16, Express 5, Socket.IO, PostgreSQL via raw `pg`, ExcelJS).
2. **Our stack wins every conflict.** If a reference repo solves something in a stack-specific way (e.g. Django signals, Laravel queues, FastAPI background tasks), translate the *concept* to our Node/Next.js equivalent. Never pull in a second backend framework, a second language, or an ORM to "borrow" a pattern directly.
3. **One repo, one concern.** When implementing a feature, consult only the repo(s) mapped to that concern in Section 2. Do not browse unrelated repos "just in case" — it wastes tokens and context.
4. **Read before you build, not instead of building.** Skim the mapped file/folder for a concern, note the pattern in one or two sentences, then implement. Do not reproduce the reference repo's file structure, naming, or comments.
5. **If a reference repo contradicts the master prompt, the master prompt wins.** The repos show *a* way, not *the* way — our spec in `MASTER_PROMPT.md` is the source of truth for scope, schema, and sequencing.
6. **Offline-sync has no direct reference repo.** No open-source repo matched our exact offline-form-queue need closely enough to clone for logic. Use `opensrc/offline-queue/simpletracker` only for the *shape* of an IndexedDB outbox + sync-on-reconnect pattern; implement the actual queue using Workbox Background Sync + IndexedDB directly, per the pattern described in Section 2.
7. **Shallow clones are read-only.** Never `git push`, never add these as git submodules or dependencies, never run their dev servers against our DB or ports.
8. **Verify every repo is live and real before cloning it.** For each repo listed in Section 2, check (via `gh repo view <owner>/<repo>` or its GitHub page) that it is not archived, has a reasonably recent last commit, and that its visible source files actually implement what its README claims — not a stub or abandoned skeleton. If a repo fails this check, do not clone it. Report it as a dropped reference and note the resulting gap in the component map rather than cloning dead or misleading material. Do this before running any `git clone` command in `MASTER_PROMPT.md` Section 3.
9. **When done with a concern, say so.** After implementing a feature that had a mapped reference, state in one line which repo informed it and what was (and wasn't) reused as a pattern.
10. **Verify the Section 3 stack risks before Day 2.** These are known version-compatibility traps in the exact package versions installed for this project (checked Dec 2026). Do not assume they're fine — confirm each one explicitly and fix before building on top of it.

---

## 2. Component Map

Each entry: **what we're building** → **which repo in `opensrc/` to consult** → **what to take (logic only)** → **what to ignore**. Apply Rule 8 to every repo below before cloning it.

### A. QR → Public Lead Form flow
- **Repos:** `opensrc/lead-capture-flow/tapcard`, `opensrc/lead-capture-flow/devcard`
- **Take:** the request lifecycle from "QR scanned" to "lead stored" — URL structure (`/f/:slug` or `/c/:slug` style), what the public submission endpoint validates and returns, how the lead gets associated with its originating campaign/card.
- **Ignore:** their auth/CRM/Kanban features, their specific DB schema, their UI components.

### B. Admin Dashboard + Native Export (CSV/Excel/PDF)
- **Repos:** `opensrc/dashboard-export/chaiforms`, `opensrc/dashboard-export/expressforms`
- **Take:** how the "export" action is scoped (full list vs. filtered view), what columns/metadata get included, how the export endpoint is separated from the live-read endpoint (don't regenerate the file on every table render — only on export click).
- **Ignore:** their PDF export path (out of scope for us), their multi-tenant/role system, their integrations (Discord, Google Sheets) — we are explicitly not adding third-party sync.

### C. Real-Time Dashboard (Socket.IO push, no polling)
- **Repos:** `opensrc/realtime-dashboard/smartparkingsystem`, `opensrc/realtime-dashboard/realtime-dashboard-react`
- **Take:** the WebSocket broadcast pattern — backend emits an event on new DB row, frontend subscribes once and patches local state (not a full refetch) on each event; reconnect/backoff handling on the client.
- **Ignore:** SmartParkingSystem's FastAPI/Python backend and ESP32/YOLO pieces entirely — we only want the broadcast-on-write → live-UI-patch *shape*, reimplemented in Express + Socket.IO.

### D. Offline Submission Queue
- **Repo:** `opensrc/offline-queue/simpletracker` (shape reference only — see Rule 6)
- **Take:** the outbox-queue concept — mutations write to IndexedDB immediately, a background sync attempt fires, failures stay queued and retry on reconnect; a visible per-item sync status.
- **Ignore:** Supabase, MUI, Zustand, and all of its unrelated notes/tasks features — we only want the write-path/outbox pattern, implemented with Workbox Background Sync against our own `/api/leads` endpoint, with a client-generated UUID per submission so the server can dedupe on replay.

### E. Excel Generation (no middleman)
- **No repo needed** — this is a direct library implementation, not a pattern to extract from a reference app.
- **Library:** ExcelJS, called server-side in the export endpoint identified in Component B. Pulls live rows from PostgreSQL via parameterized `pg` queries, builds a workbook in memory, streams it as the response. No Google Sheets API, no CSV-then-convert step.

### F. QR Code Generation
- **No repo needed** — direct library implementation.
- **Library:** `qrcode` (npm), generated once per campaign at creation time, encodes the public form URL (`/f/:campaignId`), stored or regenerated on demand for the printable asset.

### G. Database Layer (PostgreSQL, no ORM)
- **No repo needed** — direct implementation, raw SQL over `pg` (node-postgres).
- **Why:** PostgreSQL handles genuine concurrent writers across connections correctly — this matters because the client's usage is recurring and growing over time (repeated events, more submissions), not a one-off script. An ORM was dropped (Prisma 7 specifically) because it requires a driver adapter or it throws immediately on client creation — an avoidable failure point. Raw `pg` with parameterized queries has no such crash surface, no code-gen step, and no extra abstraction between the app and the database.
- **Required:** a tuned `pg.Pool` (explicit max connections + statement timeout — do not rely on driver defaults under a 500-1,000 concurrent burst); `node-pg-migrate` for versioned schema changes; every write path (public submission AND offline-queue sync-replay) inserts idempotently via a `client_uuid` unique constraint with `ON CONFLICT (client_uuid) DO NOTHING`; scheduled `pg_dump` backups to an S3-compatible bucket. Full setup steps are in Section 3.

---

**Build order dependency:** A and C must work end-to-end (form → DB → socket → live dashboard row) before starting D (offline queue) or B's export (nothing meaningful to export yet). See `MASTER_PROMPT.md` Section 4 for the full day-by-day sequence.

---

## 3. Known stack risks (verify on Day 1, not discovered on Day 5)

These are real version-compatibility issues in the exact package versions installed, confirmed against current docs/release notes as of Dec 2026. Fix all of these before writing feature code on top of them.

1. **Database setup — PostgreSQL + raw `pg`, no ORM. Follow this exactly.**
   - Install: `pg`, `@types/pg`, `node-pg-migrate` (dev dependency). Do **not** install `prisma` or `@prisma/client` — an ORM was deliberately excluded from this build, see Component G above.
   - `db/pool.ts`: one shared `pg.Pool` instance for the whole process. Set `max` (e.g. start at 20, tune after load testing), `idleTimeoutMillis`, and `statement_timeout` explicitly — do not leave these at library defaults, since the default behavior can exhaust connections or hang under a burst of 500-1,000 concurrent submissions.
   - Migrations: `db/migrations/*.sql` managed by `node-pg-migrate`. Initial migration creates `campaigns` (id, name, field_schema JSONB, created_at), `leads` (id, campaign_id FK, **client_uuid UNIQUE** — the idempotency key, data JSONB, score, status, created_at), `admin_users`. Index `leads` on `campaign_id` and `created_at`.
   - Every insert path (public submission endpoint AND the offline-queue sync-replay endpoint) must use `INSERT INTO leads (...) VALUES (...) ON CONFLICT (client_uuid) DO NOTHING` — this is what makes a duplicate network retry or offline-queue replay safe instead of an error or a duplicate row. No write path may skip this.
   - Emit the Socket.IO broadcast only *after* the insert query resolves successfully — never before, so the dashboard can't show a lead that didn't actually persist.
   - Add process-level `uncaughtException`/`unhandledRejection` handlers and run under a process manager (pm2 or systemd `Restart=on-failure`) so one request's failure during a burst can't silently take down in-flight writes for concurrent requests.
   - Before marking the DB layer done: load-test with 500-1,000 concurrent POSTs (autocannon or k6), including duplicate `client_uuid`s in the mix. Pass criteria: zero 5xx, and final row count equals the count of *unique* `client_uuid`s sent (proves dedupe works under real concurrency). If connections are exhausted or requests time out, tune the pool size and/or Postgres `max_connections` before proceeding, not after.
   - Set up scheduled `pg_dump` to an S3-compatible bucket (daily is sufficient for v1). Continuous WAL archiving (pgBackRest/WAL-G) is a valid future upgrade but not required this week.

2. **TypeScript 7.1.2 — test it for real before trusting it.** TS7 is a from-scratch Go rewrite; `typescript-eslint` and most framework type-checking only gained a stable API to hook into as of TS 7.1. On Day 1, run `npx tsc --noEmit` and a full ESLint pass with the TS rules enabled. If either fails or behaves oddly, drop to TypeScript 5.9 or 6.x — nothing in this build needs TS7's compile speed badly enough to risk tooling breakage on a 1-week single-client build.

3. **Zod 4 syntax — do not write v3-style schemas.** Zod 4 replaced `message` / `invalid_type_error` / `errorMap` with one unified `error` param, and some string validators moved to top-level functions. Audit every schema in `packages/shared` for old-style error customization (`errorMap`, `invalid_type_error`, bare `message:` inside validator options) — these can silently no-op instead of erroring, which is worse than a build failure.

4. **Express 5 wildcard routes changed.** `app.use('*', ...)` as a bare wildcard no longer works — use a named wildcard like `app.use('/*splat', ...)`. Also note `express.static()`/`res.sendFile()` now ignore dotfiles by default (fine for us, just don't rely on serving anything dotfile-prefixed). `express-rate-limit`, `helmet`, and `cors` all declare Express 5 support — no library-level conflict there, just audit any catch-all route.

5. **Node version floor.** ESLint 10 needs Node `^20.19.0 / ^22.13.0 / >=24` — this is the binding constraint. Set `.nvmrc` / `package.json engines` to **Node 20.19+ or 22.13+**, and verify the Docker base image and any CI runner match. An older "Node 18 LTS" base image will fail at the tooling level before application code runs. `pg` and Express 5 both need only Node 18+, so they don't further raise this floor.

6. **Reference-repo staleness is a build risk too.** An abandoned or archived repo in `opensrc/` can silently waste a build day if its logic is trusted without checking it still reflects working, current code. Apply Rule 8 before every clone — this is not optional diligence, it's part of the Day 1 checklist.

Minor/non-blocking: `eslint-config-next@16.4+` does support ESLint 10, but some of its own peer plugins (`eslint-plugin-react`, etc.) may not yet declare ESLint 10 in their peer ranges — expect noisy peer-dependency warnings on install, not actual breakage, unless `--strict-peer-deps` is enforced.
