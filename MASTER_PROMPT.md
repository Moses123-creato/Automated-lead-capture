# MASTER PROMPT — Automated Lead Capture System

Single client build. Backend-first. No multi-tenant in v1. No middleman (no Google Sheets, no third-party API) anywhere in the data path. Must sustain recurring, growing usage over time — this is not a one-off event tool, it travels with the client to repeated admissions fairs/events, so the architecture must hold up as volume grows, not just survive one week.

---

## 1. Product

**What it is:** a QR-driven lead capture system with two interfaces:

1. **Public interface** — a visitor scans a campaign QR code, lands on a mobile-first form, submits their details. Works even on bad/zero connectivity.
2. **Admin dashboard** — the single admin sees every submitted lead appear live (no refresh), can search/filter, and exports the current view as a real `.xlsx` file on demand.

**Core flow:**

```
Admin creates campaign in dashboard
        → system generates a QR code pointing to /form/:campaignId
Visitor scans QR → public form loads
        → submits (online: straight to API | offline: queued locally)
Backend writes lead to PostgreSQL (idempotent on client UUID)
        → broadcasts new lead over WebSocket
Dashboard table updates live, no polling, no refresh
Admin clicks "Export" → backend streams a freshly generated .xlsx
        (ExcelJS, built from live DB rows — opens clean in Excel/Sheets/LibreOffice)
```

### Default campaign field schema

A campaign is a form instance: when the admin clicks "New campaign," the system creates a campaign record with a **pre-populated field schema** (below) and immediately generates its QR code — the admin does not type field definitions to get started. Fields can be edited, added, or removed per campaign afterward; this schema is just what ships on creation.

| Field | Type | Options / notes |
|---|---|---|
| First name | text | required |
| Last name | text | required |
| Date of birth | date | |
| Email address | email | required, validated |
| Country | text | |
| Course of study | text | free text |
| Program | select | **Bachelor's, Master's** |
| Level of education | select | **Secondary school certificate, Diploma, Bachelor's, Master's** |
| Academic referee | text | |
| Consent checkbox | boolean | required before submit — "I agree that my details may be stored and used to contact me about admission." |

Note: "Program" and "Level of education" are deliberately separate fields with overlapping values — Program narrows to the qualification being applied *for*, Level of education captures the qualification already *held*. Keep them as two distinct dropdowns, not one merged field.

Schema is stored as a `JSONB` column on the campaign record (field name, type, options, required flag, order) so the form renders dynamically per campaign rather than being hardcoded — this is what makes "edit fields later" possible without a code change, and `JSONB` lets the server query into it if ever needed (e.g. "how many campaigns require a referee field").

### In scope for v1 (production-grade, one client)
- Public lead form, mobile-first, configurable fields per campaign (see default schema above)
- QR code generated per campaign, points at that campaign's form URL
- **Offline submission queue**: IndexedDB-backed outbox + Background Sync; visitor's submission is accepted instantly even with no network, synced automatically when connectivity returns, deduped on replay
- Simple lead-scoring tag (hot/warm/cold via field rules — e.g. budget field, intent field)
- Real-time admin dashboard (Socket.IO push, not polling)
- Search, filter (date range, campaign, score, status), basic stats cards
- Single admin account, JWT-gated dashboard; public form stays unauthenticated
- Native `.xlsx` export (full list or current filtered view)
- **Backend production hardening** (non-negotiable, this is what makes it "production-grade" at this scope):
  - Server-side input validation on every endpoint (never trust client, even for the offline-synced payloads)
  - Rate limiting on the public submission endpoint
  - Idempotent submission (client-generated UUID, unique constraint + `ON CONFLICT DO NOTHING` on insert) — required because of the offline queue replay and because network retries during a burst must never create duplicates or errors
  - Structured logging (request id, campaign id, lead id)
  - DB indexing on `campaign_id`, `created_at`, `status`
  - Connection pool sized and tuned explicitly (max connections, statement timeout) — must not exhaust under a burst of 500-1,000 concurrent submissions
  - Graceful WebSocket reconnect/backoff on the dashboard client
  - Env-based config (no secrets in code)
  - Centralized error handling, no raw stack traces returned to the client
  - Scheduled backups (daily `pg_dump` to an S3-compatible bucket at minimum for v1; continuous WAL archiving is a documented future upgrade, not required this week)
  - Process-level crash safety (`uncaughtException`/`unhandledRejection` handlers + a process manager auto-restart) so one request failure during a burst never silently drops others
  - Load-tested burst capacity: must sustain 500-1,000 concurrent submissions with zero data loss, verified by a load test comparing unique submissions sent vs. rows persisted — not just "it didn't crash"

### Explicitly out of scope for v1 (phase 2 — do not build now)
- Multi-tenant / multi-client support
- Role-based permissions beyond one admin
- WhatsApp or other follow-up automation
- QR-based photo capture
- Advanced analytics (geo/device breakdown, funnels)

Leaving these out does not create debt: the schema will carry a nullable `client_id`/`campaign_id` from day one so phase 2 multi-tenancy is additive, not a rewrite. PostgreSQL was chosen specifically because this additive path stays cheap — a future migration away from the DB engine itself is not something this build should ever need.

---

## 2. Stack (locked — do not deviate without flagging it)

| Layer | Choice | Why |
|---|---|---|
| Public form + dashboard UI | Next.js 16 | one codebase, SSR for fast public form load |
| API + real-time | Node/Express 5 + Socket.IO | proven pattern, simplest real-time option for this scale |
| DB | PostgreSQL, accessed via `pg` (node-postgres) with raw parameterized SQL — **no ORM** | durable, battle-tested for concurrent writes, scales with the client's growth over time; dropped Prisma specifically because Prisma 7 requires a driver adapter or it throws immediately on client creation — an avoidable failure point. Raw `pg` has no such crash surface and no code-gen step. |
| DB migrations | `node-pg-migrate` (lightweight, plain SQL-backed, no ORM coupling) | versioned schema changes without pulling in a full ORM |
| Excel export | ExcelJS | generates real `.xlsx` server-side, zero Google dependency |
| QR | `qrcode` (npm) | generated once per campaign, points to form URL |
| Offline queue | IndexedDB + Workbox Background Sync | reliable outbox pattern, works without a custom protocol |
| Auth (dashboard only) | JWT session | public form stays unauthenticated |

---

## 3. Reference repos (`opensrc/`)

We are **not copying code** from any of these. They are shallow-cloned, read-only, and used purely to understand working logic/workflow before we re-implement it natively in our own stack. Full rules and the per-repo component map live in `agent.md` — the build agent must read that file before touching any repo in `opensrc/`.

**Before cloning anything: verify each repo is live, current, and matches its own description.** For every repo below, the agent must check (via `gh repo view <owner>/<repo>` or the repo's GitHub page) that it is NOT archived, has a reasonably recent last commit, and has visible, real source files (not a stub, placeholder, or abandoned skeleton) that actually implement what its README claims — before running the clone. If a repo fails this check, do not clone it; flag it back as a gap in the component map rather than cloning dead or misleading reference material.

Clone commands (run from project root, creates `opensrc/` with categorized subfolders):

```bash
mkdir -p opensrc/lead-capture-flow opensrc/dashboard-export opensrc/realtime-dashboard opensrc/offline-queue

git clone --depth 1 https://github.com/alfredang/tapcard               opensrc/lead-capture-flow/tapcard
git clone --depth 1 https://github.com/rasvetovvv/devcard              opensrc/lead-capture-flow/devcard

git clone --depth 1 https://github.com/developedbysaad/chaiforms       opensrc/dashboard-export/chaiforms
git clone --depth 1 https://github.com/DakshNamdev/ExpressForms        opensrc/dashboard-export/expressforms

git clone --depth 1 https://github.com/Paras2611/SmartParkingSystem    opensrc/realtime-dashboard/smartparkingsystem
git clone --depth 1 https://github.com/lucasolib/realtime-dashboard-react opensrc/realtime-dashboard/realtime-dashboard-react

git clone --depth 1 https://github.com/simplesuite/simpletracker       opensrc/offline-queue/simpletracker
```

All shallow (`--depth 1`) — history isn't needed, we only read current-state logic. Run the verification check above on each repo before its clone line executes.

---

## 4. Build order (7 days)

| Day | Deliverable |
|---|---|
| 1 | Verify + clone `opensrc/`, scaffold Next.js 16 app, PostgreSQL via Docker Compose, `pg.Pool` connection module (pool size + statement timeout configured explicitly), `node-pg-migrate` wired with initial schema (campaigns, leads, admin_users — `client_id` nullable for future), JWT auth |
| 2 | Public form page + submission API + server-side validation + idempotent insert (`client_uuid` unique constraint, `ON CONFLICT DO NOTHING`) |
| 3 | QR generation tied to campaign/form URL; Socket.IO wired; broadcast fires only after a successful DB insert |
| 4 | Dashboard: live table (socket subscription), stats cards, filters/search |
| 5 | Offline queue: IndexedDB outbox, Background Sync registration, dedupe-on-sync using the same `client_uuid` idempotency key as Day 2 |
| 6 | ExcelJS export endpoint (full + filtered, styled headers); lead-scoring tags; rate limiting; structured logging |
| 7 | Scheduled `pg_dump` backup to S3-compatible storage; process-manager crash safety; **load test: 500-1,000 concurrent submissions including duplicate `client_uuid`s, verify zero data loss and correct dedupe**; error handling pass; env config audit; printable QR asset; handoff |

Do not start Day 5 (offline sync) or Day 6 (export) before the Day 2–4 core loop (form → DB → socket → dashboard) works end-to-end. Sequence matters more than speed here.

---

## 5. Production-readiness verdict

Yes — this is genuinely production-grade for **one client, with room to grow**, in 7 days, provided the hardening checklist in Section 1 is not skipped and the build order in Section 4 is followed. PostgreSQL plus raw SQL (no ORM) was chosen deliberately over both Prisma+Postgres and SQLite: it avoids Prisma 7's driver-adapter crash risk while keeping the concurrency headroom and growth path that recurring, scaling usage over time actually needs — SQLite's single-writer/single-file model would have been a future ceiling, not just a current shortcut. Multi-tenant, RBAC, and advanced analytics are correctly deferred as phase 2; they are additive to this schema, not corrective of it.

UI visual design (not covered here) is a separate pass once this backend + functional dashboard is solid.
