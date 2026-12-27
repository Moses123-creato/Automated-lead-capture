# Lead Capture Engine (v1)

Single-client, QR-driven lead capture for admissions events: an offline-tolerant public form, a JWT-gated admin dashboard with live Socket.IO updates, stored QR artifacts with per-QR attribution, read-only analytics, and server-side ExcelJS exports. PostgreSQL is accessed with raw parameterized SQL via `pg` (no ORM).

## Documentation map

| Document | Purpose |
| --- | --- |
| `README.md` (this file) | Current system state: setup, routes, contracts, data, tests |
| `PLAN.md` | Build order status against the 7-day plan and what is still open |
| `DESIGN_SYSTEM.md` | Implemented Midnight Aurora tokens, primitives, workspaces, guardrails |
| `QR_CODES_MASTER_SPEC.md` | QR Codes page and public-form capture spec (build reference) |
| `OFFLINE_SYNC_MASTER_SPEC.md` | Offline outbox, IndexedDB cache, PWA and sync spec |
| `CAMPAIGN_MASTER_SPEC.md` | Campaigns and campaign-detail page spec |
| `ANALYTICS_MASTER_SPEC.md` | Analytics page and aggregation spec |
| `design-master-spec.md` | Original visual direction and route/component reference |
| `product brief.md`, `MASTER_PROMPT.md`, `agent.md` | Product scope, 7-day master prompt, build rules |

The `*_MASTER_SPEC.md` files and `design-master-spec.md` are source/reference specs. `README.md`, `PLAN.md` and `DESIGN_SYSTEM.md` describe the implementation that currently exists in this repository.

## Stack

- **Web:** Next.js 16.5.3 (App Router, Turbopack, Tailwind CSS 4), React 19.3.1, Recharts 3.11.3, lucide-react 1.96.0, `qrcode` 1.5.4, `lottie-web` 5.13.0, Socket.IO client 4.8.4
- **API:** Node.js, Express 5.3.0, Socket.IO 4.8.4, Zod 4.6.7, Pino / pino-http, JWT (`jsonwebtoken`), bcryptjs, helmet 9, express-rate-limit 8.7.6, ExcelJS 4.4, `qrcode` 1.5.4
- **Database:** PostgreSQL 16 (Docker Compose), `pg` + `node-pg-migrate` SQL migrations
- **Offline / PWA:** service worker source `apps/web/src/sw/public-sw.ts` bundled by esbuild to `apps/web/public/f/sw.js`; IndexedDB outbox and form cache with a Workbox Background Sync trigger (`workbox-background-sync`)
- **Tooling:** npm workspaces, TypeScript 5.9.3, ESLint 10

## Requirements

- Node.js >= 22.13 (`.nvmrc` pins 24; verified on 24.16)
- npm 11+
- Docker with Compose
- Ports: web `3001`, API `4000`, PostgreSQL `5432` (localhost only)
- `PUBLIC_URL`: public origin encoded into newly generated QR codes and public form links. It must be the final `https://` origin in production; `apps/api/src/config/env.ts` rejects localhost/127.0.0.1 in production.

## Quick start

```bash
npm install
cp .env.example .env          # fill in real values (a local .env already exists in this checkout)
npm run db:up                 # start PostgreSQL 16 and wait for healthy
npm run db:migrate            # apply SQL migrations
npm run admin:create          # upsert the admin from ADMIN_EMAIL / ADMIN_PASSWORD in .env
npm run dev                   # API on :4000 and web on :3001
```

Local dev credentials live in the git-ignored `.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`). Nothing secret is committed.

Existing campaigns created before the QR migration can be given a stored primary QR without touching their leads:

```bash
npm run qr:backfill -w @lead-capture/api
```

Smoke checks:

```bash
curl http://localhost:4000/api/health
curl -X POST http://localhost:4000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"<ADMIN_EMAIL>","password":"<ADMIN_PASSWORD>"}'
```

## Workspaces

| Path | Package | Purpose |
| --- | --- | --- |
| `apps/web` | `@lead-capture/web` | Next.js app: login, six dashboard workspaces, public form at `/f/:campaignId` and `/f/q/:token`, service worker + manifest |
| `apps/api` | `@lead-capture/api` | Express 5 + Socket.IO API, auth, QR generation/artifacts, Excel export, scripts |
| `db` | `@lead-capture/db` | Shared tuned `pg.Pool` and SQL migrations |
| `packages/shared` | `@lead-capture/shared` | Zod schemas, default field schema, validation builders and shared DTOs |

## Scripts (root)

- `npm run dev` / `dev:api` / `dev:web` / `dev:packages`
- `npm run build`, `npm run typecheck`, `npm run lint`
- `npm run test` — builds shared, then runs API integration + load tests against the separate test database
- `npm run db:up`, `db:down`, `db:logs`, `db:migrate`, `db:rollback`
- `npm run admin:create`
- `npm run start`

API workspace scripts: `npm run test -w @lead-capture/api`, `npm run qr:backfill -w @lead-capture/api`, `npm run admin:create -w @lead-capture/api`.

Web workspace scripts: `npm run build:sw -w @lead-capture/web` bundles the service worker with esbuild (also invoked by `predev`, `prebuild` and `prestart`).

## Web routes

| Route | Surface |
| --- | --- |
| `/` | Client redirect: `/dashboard` when a token exists, otherwise `/login` |
| `/login` | Admin sign-in (campus photo + Aurora glass split card) |
| `/dashboard` | Overview: live stats, charts, live feed, latest-campaign QR share card |
| `/dashboard/leads` | Leads table with search/filter/date/score/status/QR-source filters, live arrival patching, detail drawer, `.xlsx` export action |
| `/dashboard/campaigns` | Create campaign, created-campaign cards with stored QR thumbnails, lead counts, delete rules |
| `/dashboard/campaigns/[id]` | Campaign detail: rename, lead count, QR share panel, dynamic form field editor with live preview, delete, print sheet |
| `/dashboard/analytics` | Read-only analytics over campaigns/leads with range, campaign and granularity filters stored in the URL |
| `/dashboard/export` | Campaign-scoped Excel export workspace with column preview and exact lead count |
| `/dashboard/qr` | Every campaign's stored current + history QR codes, per-QR lead counts, lifecycle actions, download/print |
| `/f/:campaignId` | Public campaign form (unauthenticated, works offline after first load) |
| `/f/q/:token` | Public form opened from a stored QR token; attributes submissions to that QR code |
| `/f/manifest.webmanifest`, `/f/sw.js` | Public PWA manifest and service worker |

Each dashboard route has a matching `loading.tsx` and skeleton; dashboard pages set `export const instant = false`.

## API

Admin routes require `Authorization: Bearer <JWT>` from `POST /api/auth/login`. Errors use `{ "error": { "code", "message", "details?", "requestId?" } }`.

### Core

- `GET /api/health` — liveness + `SELECT 1` database check
- `POST /api/auth/login` — rate-limited (20 / 15 min), returns `{ token, expiresIn, admin }`
- `GET /api/auth/me` — returns `{ admin }`

### Campaigns (admin)

- `POST /api/campaigns` — body `{ name }`; creates a campaign with the default 10-field schema and, in the same transaction, generates and stores its first primary QR code labeled `Main QR`; `201 { campaign }`
- `GET /api/campaigns` — `{ campaigns }`, newest first
- `GET /api/campaigns/:id` — `{ campaign }`; `404 NOT_FOUND` if missing
- `PATCH /api/campaigns/:id` — body `{ name?, field_schema? }` (at least one); returns `{ campaign }`. Schema changes never retro-apply: existing lead data is preserved, and a renamed/removed field's stored values remain untouched.
- `DELETE /api/campaigns/:id` — `204` on success; `409 CAMPAIGN_HAS_LEADS` with `details.leadCount` when the campaign still has leads. Deleting a campaign cascades its stored QR codes (`ON DELETE CASCADE`); leads reference QR codes with `ON DELETE SET NULL`.

A campaign is `{ id, name, fieldSchema: FieldDefinition[], createdAt, updatedAt }` where each field is `{ key, label, type, required, options, order }` and `type` is `text | email | date | select | boolean`. New campaigns start with `firstName`, `lastName`, `dateOfBirth`, `email`, `country`, `courseOfStudy`, `program`, `levelOfEducation`, `academicReferee`, `consent` (`DEFAULT_CAMPAIGN_FIELD_SCHEMA` in `packages/shared`).

### Leads (admin)

- `GET /api/leads` — paginated, newest first. Query params (all optional):
  - `page` (default 1), `pageSize` (default 25, max 100)
  - `campaign` (campaign UUID), `qrCodeId` (QR UUID), `status`, `score` (`hot | warm | cold`)
  - `from`, `to` (ISO date `YYYY-MM-DD` or ISO datetime; inclusive, date-only `to` covers end of day)
  - `search` — case-insensitive match across all lead data fields and the campaign name
  - Response: `{ leads, pagination: { page, pageSize, total, totalPages } }`; each lead is `{ id, campaignId, campaignName, clientUuid, data, score, status, createdAt, qrCodeId, qrLabel }`
- `GET /api/leads/export` — same filters as `GET /api/leads` minus pagination. Returns an `.xlsx` attachment named `leads-<campaign-slug>-<YYYY-MM-DD>.xlsx` (or `leads-all-campaigns-...`). Builds an ExcelJS workbook in memory with submitted form-field columns only, in campaign form order (or merged unique columns across campaigns for all-campaigns exports); styled frozen header, auto-filter, column widths, date formats (`yyyy-mm-dd`) and `No store` caching. No system columns are appended.

### QR codes (admin)

- `GET /api/qr-codes` — optional `?campaign=<uuid>`; returns `{ qrCodes }` with `{ id, campaignId, campaignName, label, publicToken, publicUrl, isPrimary, active, leadCount, lastLeadAt, createdAt, deactivatedAt, artifactSha256, artifactSizePx }`
- `POST /api/campaigns/:campaignId/qr-codes` — body `{ label, makePrimary? }` (`label` 1–80 chars); generates and stores a 1024 px PNG + SVG artifact, `201 { qrCode }`
- `GET /api/qr-codes/:id/artifact?format=png|svg&download=1` — serves the exact stored artifact with `ETag` = SHA-256, immutable private caching and optional download filename; no browser-side regeneration
- `PATCH /api/qr-codes/:id` — body `{ active?, isPrimary? }` with at least one; server keeps one active current QR where possible (making a code current pauses/demotes others; pausing the current code promotes the newest active other; reactivating promotes only when the campaign has no active current code); `200 { qrCode }`

QR generation uses 1024 px, error correction `M`, quiet zone `4`, and a 12–32 char URL-safe token; `publicUrl` is `${PUBLIC_URL}/f/q/${token}`. Stored artifacts are not regenerated on download.

### Public (no auth)

- `GET /api/public/campaigns/:id` — form definition only: `{ id, name, fields }` sorted by `order`; `404 CAMPAIGN_NOT_FOUND`; `Cache-Control: no-store`
- `GET /api/public/qr/:token` — resolves an active QR: `{ campaign: { id, name, fields, updatedAt }, qr: { token, label } }`; `404 QR_NOT_FOUND` unknown/malformed token, `410 QR_INACTIVE` paused code; `Cache-Control: no-store`
- `POST /api/public/campaigns/:id/leads` — body `{ client_uuid, data, qr_token? }`; `data` is validated dynamically against the campaign's `field_schema` (unknown keys, invalid options, future birth dates and false/missing consent are rejected with `400 VALIDATION_ERROR`). Optional `qr_token` must belong to that campaign, otherwise `400 INVALID_QR_TOKEN`; an accepted token stores `qr_code_id` on the lead.
  - Idempotent: `client_uuid` is generated by the client. A new row returns `201 { lead }` and emits Socket.IO `lead:created` to authenticated admins after the insert commits; a repeat `client_uuid` returns `200` with the same body and emits no event.
  - New leads are stored with `score: null` and `status: "new"`. Lead-scoring rules are not defined yet.
  - Rate limited per IP by `LEAD_RATE_LIMIT_MAX` / `LEAD_RATE_LIMIT_WINDOW_MS` (defaults `2000` per 15 min) with `Retry-After` on `429 RATE_LIMITED`; body limit `100kb`. Request logs contain IDs, not personal data.

### Realtime

- Socket.IO shares the API port: admin JWT via `auth: { token }`; rejects missing/invalid tokens with `UNAUTHORIZED`. `lead:created` events carry a full `LeadDTO` (including `campaignName`, `data`, `score`, `status`, `createdAt`, `qrCodeId`, `qrLabel`) so live views append/patch without refetching. Events are emitted only to authenticated admins, once per new lead, after the insert commits; duplicates and socket failures never fail the request or emit a second event.
- The web client reconnects with backoff, tracks `live | reconnecting | offline`, and exposes `useRealtime` / `useLeadStream`. Live consumers include Overview, Leads, Campaigns, Analytics, Export, QR Codes and campaign detail counts. No polling loop.

### Offline public form

- The service worker is bundled from `apps/web/src/sw/public-sw.ts` to `apps/web/public/f/sw.js` by `npm run build:sw -w @lead-capture/web` (also run by `predev`, `prebuild` and `prestart`). It caches public `/f/...` pages and static assets (network-first pages, cache-first static assets with a cached offline fallback page); it never caches `/api`, `/dashboard` or `/login`, and MP4 video is not cached.
- IndexedDB database `lce-public` (v1) has `formCache` and `outbox` stores. A loaded form definition is cached so it can reopen offline; submissions are written to the outbox immediately with a client-generated UUID and sent via `submitLeadOnce`.
- Foreground sync runs on mount, `online`, `visibilitychange` (when visible) and a backoff timer. The service worker registers a Workbox Background Sync queue (`workbox-background-sync:lce-lead-outbox`) as a best-effort wake-up trigger; the Workbox queue never stores lead payloads — the app's IndexedDB outbox is the durable store for PII. When the sync event fires, the worker runs `runOutboxSyncCore` and broadcasts changes on the `lce-outbox-sync` BroadcastChannel. Unsupported Background Sync falls back to foreground sync.
- Outcomes: confirmed success → `success` view with Lottie celebration (disabled to a final frame under reduced motion); network/408/429/5xx → `queued` with automatic retry (2 s exponential backoff capped at 30 s, honoring `Retry-After` capped at 5 min) plus Retry now; validation/invalid-QR/404/410 → `needs_attention`, where the visitor reviews saved details before retrying.
- The form shows distinct unavailable/paused/offline-first-load/error states and indicates when it is showing a cached offline copy. Offline replay is deduped server-side on `client_uuid`.

## Database

- `campaigns` (`id`, nullable `client_id`, `name`, `field_schema` JSONB array, `created_at`, `updated_at`)
- `admin_users` (`id`, nullable `client_id`, unique lower-case `email`, `password_hash`, `created_at`)
- `leads` (`id`, nullable `client_id`, `campaign_id` FK `ON DELETE RESTRICT`, unique `client_uuid`, `data` JSONB object, nullable `score` hot/warm/cold, `status` default `new`, nullable `qr_code_id` FK `qr_codes` `ON DELETE SET NULL`, `created_at`)
- `qr_codes` (`id`, nullable `client_id`, `campaign_id` FK `ON DELETE CASCADE`, unique `public_token`, `label`, `is_primary`, `active`, `public_url`, stored `png` bytea, stored `svg` text, `artifact_sha256`, `artifact_size_px`, `error_correction`, `quiet_zone`, `created_by` FK `admin_users` `ON DELETE SET NULL`, `created_at`, `deactivated_at`; one primary per campaign enforced by a partial unique index)
- Indexes: `leads(campaign_id)`, `leads(created_at DESC)`, `leads(status)`, `leads(qr_code_id)`, `qr_codes(campaign_id, created_at DESC)`, primary QR uniqueness, plus `client_id` indexes

Migrations are SQL files in `db/migrations` applied with `node-pg-migrate` (`npm run db:migrate`):

1. `1766561000000_initial-schema.sql`
2. `1798114667479_campaigns-updated-at-nullable-score.sql`
3. `1798243200000_qr-codes-and-lead-attribution.sql`

Applied migrations are never edited; schema changes are added as new migrations (`npm run db:migrate:create -w @lead-capture/db -- <name>`).

## Tests

```bash
npm run test
```

Integration tests live in `apps/api/tests` and use Node's built-in test runner (`node:test` via `tsx`). They run against a separate `lead_capture_test` database, not the dev database. The `pretest` script creates that database if missing, applies all migrations to it, and upserts a test admin. Connection string and test admin credentials come from `TEST_DATABASE_URL`, `TEST_ADMIN_EMAIL`, `TEST_ADMIN_PASSWORD` (see `.env.example`).

Suites cover:

- `campaigns.test.ts` — admin auth guards, campaign creation with default schema and initial QR, retrieval, field-schema update/no-retro-apply, delete rules
- `leads.test.ts` — public dynamic validation, idempotency (sequential and 50 concurrent duplicates), admin filters/pagination/search/date semantics
- `realtime.test.ts` — socket auth rejection, post-commit `lead:created` delivery once, QR attribution once, broadcast-failure isolation
- `load.test.ts` — 1,000 unique submissions in waves of 500 concurrent requests from one IP; no 5xx, no 429, stored rows equal unique `client_uuid`s
- `qr-codes.test.ts` — QR admin auth, stored artifact creation/hash/ETag, lifecycle/primary invariants, public QR endpoint (active/paused/unknown), QR token attribution and duplicates, export of submitted form fields only + `qrCodeId` filter, backfill idempotency

## Notes

- **TypeScript version:** TS 7.1.2 compiled all four projects successfully in a scratch check, but `eslint-config-next@16.5.3` and `typescript-eslint@8.77.0` declare peer `typescript >=4.8.4 <6.1.0`, and a clean npm install with TS 7.1.2 fails with `ERESOLVE`. The scaffold therefore pins TypeScript `5.9.3`.
- **Reference repos:** Seven reference repositories were verified live and shallow-cloned into `opensrc/` (git-ignored, read-only). They are for logic patterns only; no code has been copied.
- **Scoring:** the `score` column/field exists as nullable, and the UI renders `Unscored` when null, but no hot/warm/cold scoring rules are implemented.
- **Roadmap and open production items:** see `PLAN.md`.
