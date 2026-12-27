# QR Codes Page — Master Build Spec

**Page:** `/dashboard/qr` (`QR Codes`)
**Public result:** `/f/q/:token` and `/f/:campaignId`
**Status:** Build spec only. No application code, schema, environment, or credential changes have been made.
**Date:** 2026-12-26
**Workspace:** `/home/moses/projects/lead-capture-engineV0`

---

## 1. Mission

Turn `/dashboard/qr` into the canonical place where the admissions admin can:

1. See a real QR code for **every campaign**, plus every previous QR code ever generated for that campaign.
2. **Re-download any QR code** — including older versions — from the exact artifact stored in the database, not from a browser regeneration that might differ.
3. See **how many leads arrived through each QR code**, with every lead linked to the QR code that captured it.
4. Copy each QR code's direct public link, open the public form in one click, print a single sheet, or print all current QR sheets.
5. Give a student a QR code that opens the **public form directly** — no login, no account, no app install — and keeps working when the phone's connection is poor or drops after the form has loaded once.

### 1.1 What “each lead's QR code” means here

QR codes are **campaign-level capture sources**, not one code per lead.

- Each campaign can have multiple QR versions (for example “Main poster”, “Science fair banner”, “Library desk”).
- A student scans one campaign QR → the form opens → the submitted lead stores `qr_code_id`.
- The QR page shows the exact lead count and recent lead metadata for that QR.
- Leads have a **source QR**, so opening a lead can show which QR captured it, and a QR's count can open the filtered leads list.
- One QR per individual lead is **out of scope**: a lead does not exist before capture, a per-lead QR would expose lead identity in a public URL, and it would add no capture value.

### 1.2 Why this is a full-stack change, not a page reskin

The current API and database do **not** store QR codes, do **not** attribute leads to a QR source, and the public form route/PWA/offline outbox does not exist. These are required for the requested behaviour:

- Database migration for `qr_codes` and `leads.qr_code_id`.
- Server-side QR generation and storage of the exact PNG/SVG artifacts.
- Anonymous public QR/form endpoints and idempotent submission with QR attribution.
- Public form UI at `/f/q/:token` and `/f/:campaignId`.
- Service worker + IndexedDB form cache + submission outbox for offline tolerance.
- QR Codes page and supporting components.

**Approval gate:** The repo guardrail forbids changing backend schema/contracts or adding dependencies without explicit approval. Section 9 lists the exact approvals needed. Until approved, do not fake persisted QRs, counts, history, or attribution in the UI. The current placeholder may remain a placeholder; it must not present generated-only codes as stored history.

---

## 2. Reference Files The Agent Must Read

### 2.1 Authoritative product, design, and guardrail documents

| File | Read for |
| --- | --- |
| `design-master-spec.md` | §4 current API/realtime/auth contracts, §5.1/§5.2 routes, §9.7 QR rendering, §10.5 ShareCard, §12 QR Codes locked requirements, §13 accessibility/responsive/performance, §14 A1–A8 guardrails |
| `product brief.md` | §6.1 public form, §6.5 campaign QR panel, §6.8 resilience/idempotency, §6.9 “no invented metrics” rule, offline outbox and replay journey |
| `ANALYTICS_MASTER_SPEC.md` | Spec structure, exact-data discipline, honest empty/error/loading states |
| `CAMPAIGN_MASTER_SPEC.md` | Page shell patterns, routing conventions, direct-link rules, delete guardrails, existing QR download conventions |

### 2.2 Data, API, and shared contracts (read-only until approved)

| File | Read for |
| --- | --- |
| `db/migrations/1766561000000_initial-schema.sql` | `campaigns`, `admin_users`, `leads` table shapes; `client_id` is nullable; leads FK is `ON DELETE RESTRICT`; `client_uuid` is unique |
| `db/migrations/1798114667479_campaigns-updated-at-nullable-score.sql` | `campaigns.updated_at`; nullable `leads.score` |
| `db/package.json` | node-pg-migrate workflow; migrations are SQL files under `db/migrations` |
| `apps/api/src/config/env.ts` | Existing env validation; no canonical public URL variable yet |
| `apps/api/src/app.ts` | Route mounting, CORS, JSON limit, realtime server |
| `apps/api/src/routes/campaigns.ts` | Campaign CRUD, create/delete guardrails, existing response shapes |
| `apps/api/src/routes/public-campaigns.ts` | Anonymous form definition and idempotent submission; rate limiting; `lead:created` emission |
| `apps/api/src/routes/leads.ts` | Lead list filters/export query and columns; no QR filter yet |
| `apps/api/package.json` | `tsx` scripts, test file list, dependencies — `qrcode` is **not** installed in the API workspace |
| `packages/shared/src/index.ts` | Zod schemas, `DEFAULT_CAMPAIGN_FIELD_SCHEMA`, `buildLeadSubmissionValidator`, DTOs, `lead:created` |

### 2.3 Existing web components and patterns

| File | Read for |
| --- | --- |
| `apps/web/src/app/dashboard/qr/page.tsx` | Current `PagePlaceholder`; preserve `export const instant = false;` when replacing |
| `apps/web/src/app/dashboard/campaigns/page.tsx`, `apps/web/src/components/campaigns/*` | Server page + `<Suspense>` + client view pattern; loading/error/401 handling; campaign card and QR panel |
| `apps/web/src/components/overview/ShareCard.tsx` | Current client-side QR rendering, copy/download helpers, and `Open form` link |
| `apps/web/src/components/campaigns/CampaignQrPanel.tsx` | Current QR tile, copy/download/print/open-form actions |
| `apps/web/src/lib/api.ts` | Typed fetch wrapper, `ApiError`, DTOs, `publicFormUrl`, `qrDownloadFilename` |
| `apps/web/src/lib/realtime.ts` | `useRealtime` / `useLeadStream`; reconnect + snapshot refresh convention |
| `apps/web/src/app/dashboard/leads/*`, `apps/web/src/components/leads/*` | How campaign query filters and lead drawers are wired; QR source filter/column must follow this |
| `apps/web/src/app/globals.css` | Glass tokens, `.qr-tile`, existing `.campaign-print-sheet` print rules, reduced-motion patterns |
| `apps/web/package.json`, `apps/web/next.config.*` | `qrcode` + `@types/qrcode` already installed in web; Next 16 `cacheComponents` |

### 2.4 UI primitives (read exact props before use)

`Button`/`buttonVariants`, `GlassCard`, `ChartHeading`, `CopyButton`, `Modal`, `ConfirmDialog`, `EmptyState`, `PageHeader`, `LivePill`, `useToast`, lucide icons.

### 2.5 Background / non-authoritative

- `/tmp/opencode/verify-*.mjs` and `/tmp/opencode/shots/` — prior Playwright verification patterns only; not repo source or production behaviour.
- Existing seed/dev DB: campaign **Open Day — Lagos 2026**, id `aa643d77-3249-474d-bba9-898f9ce2ea07`, 10 fields, exactly 10 leads (all `score: null`, `status: "new"`), admin credentials in `.env`.

---

## 3. Hard Guardrails (Must Not Violate)

From `design-master-spec.md` §14 and the existing specs:

- **A1 — Scoring is not implemented.** Do not show scores, “hot lead” flags, or conversion claims on this page.
- **A2 — Lead status is read-only.** Do not add status editing, pipeline stages, or conversion metrics here.
- **A3 — Real data only.** Every campaign, QR code, token, artifact, count, and date must come from the real API/DB. No mock QR arrays, fake “scanned 42 times” numbers, placeholder history, or seeded UI state.
- **A4 — No backend contract/schema changes without explicit approval.** Section 9 must be approved before creating migrations, adding routes, or changing shared schemas. Do not silently change existing campaign/lead contracts.
- **A5 — Auth.** Admin JWT stays in `localStorage` under `lce.token`; use existing helpers; on 401 clear token and redirect to `/login`. **The public form and public QR API never require or read the admin token.**
- **A6 — Dark mode only for the dashboard.** Public form follows the product's mobile-first visitor surface and may use a light/neutral readable form treatment consistent with the brand; no theme toggle.
- **A7 — Dependencies.** Web already has `qrcode` and `@types/qrcode`; no new web packages. Server-side artifact generation requires adding `qrcode` + `@types/qrcode` to `apps/api` **only after approval**; no Workbox/next-pwa/other dependencies — hand-write the service worker/outbox.
- **A8 — Do not commit.** Leave all changes uncommitted.

Additional hard rules:

- **No PII or secrets in QR payloads.** A QR payload is only the canonical public form URL with an opaque token. No lead names, emails, campaign IDs embedded as PII, admin tokens, or signed secrets.
- **Counts are leads, not scans.** Label counts “Leads via this QR”. A page load or failed submit is not a lead. Do not add scan/pageview tracking or labels.
- **Exact stored artifact.** Download and print must serve the PNG/SVG bytes stored in the DB for that QR record. Do not regenerate an artifact on the client or server when downloading an old code.
- **Previous codes are real history, not duplicates.** Each QR record is immutable in payload and artifact. Creating a new version never erases previous rows.
- **No retroactive attribution.** Leads created before this feature have `qr_code_id = null`; never assign them to a QR after the fact.
- **No dead controls.** `Open form` is enabled only when the public form route exists and the QR is active. `Print` is enabled only for active QRs. `Download PNG` works for paused and active QRs.
- **Offline honesty.** Never claim “sent” or show the success confirmation while a submission is only queued. Never show a cached form for a campaign/QR that has no local cache as if it were live.
- **Preserve `export const instant = false;`** on `/dashboard/qr`.
- **Approval-gated sequencing.** Implement backend first, then public form/offline, then QR page/share-surface convergence. Do not ship a QR page that links to a non-existent form route.
- **Single primary action.** The page's main white flat primary button (black text) is used once; card actions use glass/ghost/secondary treatments.

---

## 4. Current Repo Facts

| Area | Current state | Gap for this spec |
| --- | --- | --- |
| QR page | `apps/web/src/app/dashboard/qr/page.tsx` renders `PagePlaceholder` (`QR CODES`, title `QR Codes`, description `Download, copy and open the public form for every campaign.`); no `loading.tsx` | Build real gallery, history, counts, actions, and states |
| Routing | Sidebar links `/dashboard/qr`; Topbar labels it `QR Codes`; Overview `ShareCard` links `All QR codes` to `/dashboard/qr` | Keep direct routes; add public form routes |
| QR storage | No `qr_codes` table, no stored artifacts, no QR history | Add migration + server-side generation/storage |
| QR payload | `publicFormUrl(campaignId)` returns `${origin}/f/${campaignId}` via `NEXT_PUBLIC_PUBLIC_URL` or window origin | QR codes need canonical server-owned URL with opaque QR token |
| Lead source | `leads` has no `qr_code_id`; `LeadDTO` has no QR fields; `/api/leads` has no QR filter | Add nullable attribution, filter, DTO fields, export column |
| Public API | Anonymous `GET /api/public/campaigns/:id` returns `{ id, name, fields }`; `POST /api/public/campaigns/:id/leads` validates `{ client_uuid, data }`, inserts with `ON CONFLICT (client_uuid) DO NOTHING`, emits `lead:created`, rate-limits | Add QR-aware public definition and optional `qr_token` on submit |
| Public form UI | No `/f/[campaignId]` route, no `/f/q/[token]` route | Build public form (Gate 4 prerequisite/part of this work) |
| Offline/PWA | No service worker, manifest, IndexedDB form cache, or outbox. Only realtime “Offline” state + `localStorage` auth token exist | Build scoped PWA cache + IDB outbox + sync |
| Existing QR UI | `ShareCard.tsx`, `CampaignQrPanel.tsx`, `CampaignCard.tsx` generate client-side with `QRCode.toDataURL(publicFormUrl(campaign.id), { width: 264, margin: 1, errorCorrectionLevel: "M" })`; download with `qrDownloadFilename` | Converge all QR-bearing surfaces on the persisted primary QR so scans are attributed and codes match |
| QR dependencies | `qrcode` + `@types/qrcode` in `apps/web`; absent in `apps/api` | Approve API dependency for server generation |
| Dev DB | One campaign **Open Day — Lagos 2026** with 10 pre-existing leads | Backfill one primary QR for it; its 10 old leads remain `qr_code_id = null` (honest 0 QR leads until new QR submissions) |

Existing API shapes that must keep working: `CampaignDTO`, public definition `{ id, name, fields }`, lead submission `{ client_uuid, data }`, `CampaignHasLeads` 409, `.xlsx` export. New fields are additive and approval-gated.

---

## 5. Data, API, and Storage Architecture (Proposed — Requires Approval)

### 5.1 Core decisions

1. **Persisted, versioned QR records.** Every generated QR is a row in `qr_codes` containing its public token, canonical URL, label, primary/active state, and exact PNG/SVG bytes. Rows are never deleted individually; they disappear only if the parent campaign is deleted (existing rule: only zero-lead campaigns can be deleted).
2. **Direct public URL.** QR payloads point to a short direct form route: `${PUBLIC_URL}/f/q/${public_token}`. This route renders the public form itself — **no redirect, no login, no interstitial**.
3. **Attribution on the lead.** Submissions from a QR include the QR token; the server resolves it to `qr_code_id` and stores that on the lead. Submissions via the direct `/f/:campaignId` route have `qr_code_id = null`.
4. **Old QRs stay usable by default.** Creating a new version marks it current/primary (default) and leaves previous QRs active so printed posters keep working. The admin can pause/reactivate a QR; pausing blocks new form loads, not historical leads. Any old QR remains listed, downloadable, copyable, and re-activatable.
5. **Counts are SQL truth.** Per-QR lead counts come from `COUNT(leads.id)` grouped by `qr_code_id`; no client-side sampled/truncated estimate.
6. **Stored artifacts are immutable.** Generation happens only once at QR creation (or backfill). Download serves stored bytes with a checksum.
7. **Offline queued data is not lost on pause.** A valid QR token whose form was cached before pausing still counts as valid for an already-queued submit; pausing only prevents new public definition loads. Unknown/mismatched tokens are rejected.

### 5.2 Schema migration

Create a new migration (never edit applied migrations), suggested name:

`db/migrations/<timestamp>_qr-codes-and-lead-attribution.sql`

Up migration (illustrative SQL — final names stay within repo conventions):

```sql
CREATE TABLE qr_codes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  client_id uuid,
  campaign_id uuid NOT NULL REFERENCES campaigns (id) ON DELETE CASCADE,
  public_token text NOT NULL UNIQUE,
  label text NOT NULL,
  is_primary boolean NOT NULL DEFAULT true,
  active boolean NOT NULL DEFAULT true,
  public_url text NOT NULL,
  png bytea NOT NULL,
  svg text NOT NULL,
  artifact_sha256 text NOT NULL,
  artifact_size_px integer NOT NULL DEFAULT 1024,
  error_correction text NOT NULL DEFAULT 'M',
  quiet_zone smallint NOT NULL DEFAULT 4,
  created_by uuid REFERENCES admin_users (id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  deactivated_at timestamptz,
  CONSTRAINT qr_codes_label_len CHECK (char_length(btrim(label)) BETWEEN 1 AND 80),
  CONSTRAINT qr_codes_token_format CHECK (public_token ~ '^[A-Za-z0-9_-]{12,32}$'),
  CONSTRAINT qr_codes_public_url_absolute CHECK (public_url ~ '^https?://'),
  CONSTRAINT qr_codes_active_consistency CHECK (
    (active AND deactivated_at IS NULL) OR (NOT active AND deactivated_at IS NOT NULL)
  ),
  CONSTRAINT qr_codes_primary_must_be_active CHECK (NOT is_primary OR active)
);

CREATE INDEX qr_codes_campaign_created_idx
  ON qr_codes (campaign_id, created_at DESC);
CREATE UNIQUE INDEX qr_codes_one_primary_idx
  ON qr_codes (campaign_id) WHERE is_primary;

ALTER TABLE leads
  ADD COLUMN qr_code_id uuid REFERENCES qr_codes (id) ON DELETE SET NULL;

CREATE INDEX leads_qr_code_id_idx ON leads (qr_code_id);
```

Down migration: drop the `leads_qr_code_id_idx`, drop `leads.qr_code_id`, drop `qr_codes` (indexes go with table).

Notes:

- `campaigns` delete remains hard delete. `qr_codes.campaign_id ON DELETE CASCADE` is acceptable because campaign delete is already blocked when any lead exists; a zero-lead campaign's codes could never produce valid leads after deletion. `leads.qr_code_id ON DELETE SET NULL` is a safety net.
- `client_id` copies the parent campaign's `client_id` for consistency with existing tables.
- Partial unique index guarantees at most one primary per campaign. Invariant: **a primary QR is always active**. Transactions that pause/demote/promote must preserve this.
- No `scans` table/column. Only lead attribution is stored.

### 5.3 QR artifact generation

Create one shared API service (for example `apps/api/src/lib/qr-codes.ts`) used by campaign creation, explicit QR creation, and backfill:

- `public_token`: `crypto.randomBytes(9).toString("base64url")` (12 URL-safe chars) — opaque, short enough for a lower-density QR.
- `public_url`: `${PUBLIC_URL.replace(/\/$/, "")}/f/q/${public_token}`.
- Server-side `qrcode`:
  - PNG: `QRCode.toBuffer(publicUrl, { type: "png", width: 1024, margin: 4, errorCorrectionLevel: "M" })`, black modules on white background, no logo/image overlay.
  - SVG: `QRCode.toString(publicUrl, { type: "svg", margin: 4, errorCorrectionLevel: "M" })`.
  - `artifact_sha256` = SHA-256 hex of the stored PNG bytes (used for verification/ETag).
  - Quiet zone `margin: 4` is required for reliable phone scanning; do not copy the older client-side `margin: 1`.
- Both buffers/strings are stored in the same insert. Generation failure aborts the surrounding transaction; never insert a QR row without artifacts.
- `PUBLIC_URL` is the single source of truth for QR payloads. Add to API env validation: required valid absolute `http(s) URL`, no trailing slash normalization; default `http://localhost:3001` only in dev/test; reject missing or `http://localhost`/`127.0.0.1` in production. Document it in `.env.example`.
- **Domain stability warning:** an old QR's stored PNG/SVG and `public_url` are immutable. Changing domains does not rewrite old artifacts; previously printed codes still point to the old domain and become unusable if it is retired. A domain change requires generating new QR versions. Use the final public domain before printing.

### 5.4 Lifecycle rules

Status concepts are explicit, never inferred only from `is_primary`:

- **Current (primary):** `is_primary = true`, always active. Used by the large card and the campaign detail/overview share surfaces.
- **Active previous:** `active = true`, `is_primary = false`. Still opens the form, accepts leads, is counted separately, can be downloaded, copied, printed, reopened; can be promoted to current.
- **Paused (inactive):** `active = false`. New online loads of its URL show a paused screen and cannot submit; artifact remains stored and downloadable; history/count remain; can be reactivated. Deactivation never changes historical lead attribution.
- **Operations (transactional):**
  - Create QR (`makePrimary` default `true`): demote current primary if any; insert new active QR as primary (or preserve current primary if `makePrimary: false`; if campaign has no active primary, still make new primary).
  - Pause QR: set `active=false`, `deactivated_at=now()`. If it was primary, clear primary and promote the newest remaining active QR, if any.
  - Reactivate QR: set `active=true`, `deactivated_at=null`; promote to primary only if the campaign has no active primary.
  - Make current: only allowed for active QR; demote current and set target primary in one transaction.
- Campaign creation (`POST /api/campaigns`) internally creates the campaign **and** its default primary QR (`label: "Main QR"`, `makePrimary: true`) in one transaction. Request/response shape for campaigns stays unchanged. Existing API tests need the new env/DB setup and mock-free test coverage (approval-gated).
- **Backfill:** an idempotent server script using the same service creates one primary QR (`Main QR`) for every existing campaign that has no QR, using `campaign.created_at` ordering and inserting only when `NOT EXISTS`. Suggested script: `apps/api/src/scripts/backfill-qr-codes.ts` with `npm run qr:backfill -w @lead-capture/api`. Run after migration. Existing leads are not attributed.

### 5.5 Shared DTOs and schemas (additive, approval-gated)

In `packages/shared/src/index.ts`:

```ts
interface QrCodeDTO {
  id: string;
  campaignId: string;
  campaignName: string;
  label: string;
  publicToken: string;
  publicUrl: string;
  isPrimary: boolean;
  active: boolean;
  leadCount: number;      // exact COUNT from leads.qr_code_id
  lastLeadAt: string | null;
  createdAt: string;
  deactivatedAt: string | null;
  artifactSha256: string; // lets UI/verify prove stored bytes
  artifactSizePx: number;
}
```

- `LeadDTO` gains `qrCodeId: string | null` and `qrLabel: string | null` (left join `qr_codes`). The existing `lead:created` event carries the full updated `LeadDTO`.
- Create QR request schema: `{ label: string (trim, 1–80, required), makePrimary?: boolean }`. Reuse for `POST`; default label can be supplied by UI.
- Patch QR schema: `{ active?: boolean, isPrimary?: boolean }` with at least one provided; no artifact/payload mutable fields allowed.
- Public submission schema becomes a strict object: `{ client_uuid: uuid, data, qr_token?: string }`; `qr_token` optional, strict token pattern, no other keys.
- Keep `DEFAULT_CAMPAIGN_FIELD_SCHEMA` and all campaign/lead validators unchanged.
- Update Zod/type errors consistently with current `{ error: { code, message, details? } }` shape.

### 5.6 API contracts

#### Admin endpoints (Bearer `requireAdmin`)

| Method + path | Request | Response / behaviour |
| --- | --- | --- |
| `GET /api/qr-codes` | optional `?campaign=<uuid>` | `200 { qrCodes: QrCodeDTO[] }`. All QR versions for all campaigns (or one), grouped by campaign/current/history client-side. Campaigns newest first; within a campaign primary first, then `created_at DESC`. Counts and `lastLeadAt` computed in SQL with `LEFT JOIN leads` / `COUNT(leads.id)` filtered by `qr_code_id`; no N+1 queries. Includes paused codes. |
| `POST /api/campaigns/:campaignId/qr-codes` | `{ label, makePrimary? }` | `201 { qrCode }`. Validates campaign exists (`404 CAMPAIGN_NOT_FOUND`), label, generates token/URL/PNG/SVG, inserts transactionally per lifecycle rules. Never returns artifact bytes in JSON. |
| `GET /api/qr-codes/:id/artifact?format=png\|svg` | — | `200` raw stored bytes with `Content-Type: image/png` or `image/svg+xml`, `ETag: "<artifact_sha256>"`, `Cache-Control: private, max-age=31536000, immutable`. With `?download=1`, add safe `Content-Disposition: attachment; filename="..."`. Unknown id → `404 QR_NOT_FOUND`; unsupported format → `400`. Must not regenerate bytes. |
| `PATCH /api/qr-codes/:id` | `{ active?, isPrimary? }` | `200 { qrCode }` after transactional lifecycle updates. `409 QR_INACTIVE` if trying to make a paused code primary; `404` if unknown; `400` validation. Deactivating/reactivating preserves artifact and counts. |

Downloads are authenticated API requests; the client fetches with Bearer token and turns the blob into an object URL for preview/download. Do not embed the admin token in an `<img src>` query string or expose an unauthenticated artifact endpoint.

#### Public endpoints (anonymous; no admin auth, no PII logs)

| Method + path | Request | Response / behaviour |
| --- | --- | --- |
| `GET /api/public/qr/:token` | — | Active valid token → `200 { campaign: { id, name, fields, updatedAt }, qr: { token, label } }`. Unknown token → `404 QR_NOT_FOUND`; paused token → `410 QR_INACTIVE` with calm student-facing message. No redirect; `/f/q/:token` renders the form from this payload. No lead counts or admin metadata exposed. |
| `POST /api/public/campaigns/:campaignId/leads` | `{ client_uuid, data, qr_token? }` | Existing rate limit/validation/idempotency. If `qr_token` absent → `qr_code_id = null`. If present: resolve token scoped to `campaign_id`; unknown/mismatched → `400 INVALID_QR_TOKEN` (never attribute to another campaign); valid token (active **or** paused, so offline queued data is accepted) → store `qr_code_id`. Insert with `ON CONFLICT (client_uuid) DO NOTHING`; new row → `201 { lead }`, existing → `200 { lead }` unchanged source and no second event. Emit `lead:created` only for new rows. |
| `GET /api/public/campaigns/:id` | — | Keep existing direct-link contract unchanged `{ id, name, fields }`; direct submissions have no QR attribution. |

Public definition responses should be cache-safe (`no-store` or explicit revalidation) so renamed/edited campaigns are not stale; the app separately caches for offline use. Validation/rate-limit/error messages stay student-friendly.

#### Leads integration (required for traceability)

- `GET /api/leads` accepts optional `qrCodeId=<uuid>` and combines with existing filters/search/date/pagination; invalid UUID → 400. Response DTOs include `qrCodeId` and `qrLabel` (null for direct/unattributed leads), obtained by joining `qr_codes`.
- Export `.xlsx` adds a `QR code` column (QR label, or `Direct / unattributed` when null). This changes 15 → 16 columns; update existing export tests with approval.
- Leads UI: source indicator on the lead detail drawer/table and a `QR: <label>` filter chip when `qrCodeId` is in the URL; clearing it removes the param. QR page's `View leads` links directly to `/dashboard/leads?qrCodeId=<id>`. Do not add QR analytics, scan counts, or scoring/status edits.

### 5.7 Exact lead-count semantics

- Per QR: number of `leads` rows whose `qr_code_id` equals that row's id. Duplicate retries reuse the same row → one lead.
- QR page's total “Leads via QR” = sum of per-QR counts across all stored codes (including paused codes; a lead is still attributable). Leads with `qr_code_id = null` (direct link or pre-feature leads) are **not** included.
- `lastLeadAt = MAX(leads.created_at)` for that QR, null if none.
- No scan counter: loading the form without submitting increases nothing. Label every count so it cannot be mistaken for scans.
- Real-time: on new `lead:created`, if `lead.qrCodeId` matches a listed QR, increment that QR once (dedupe by `lead.id`/`clientUuid`) and update `lastLeadAt`; do not resort cards. Reconnect/refresh refetches the full list and reconciles without a skeleton flash. Unknown QR ids are ignored until refresh.

---

## 6. Public Form, Anonymous Scan Flow, and Offline Behaviour

This section is part of the requested QR functionality because a stored QR is only useful if scanning it opens a real form under real network conditions.

### 6.1 Routes and auth

- `apps/web/src/app/f/q/[token]/page.tsx` — the exact URL encoded in every QR payload. Resolves via `GET /api/public/qr/:token` and renders the public form directly.
- `apps/web/src/app/f/[campaignId]/page.tsx` — direct campaign form link (no QR attribution); resolves via existing `GET /api/public/campaigns/:id`.
- Both share one mobile-first `PublicForm` component (dynamic fields per schema, required flags, validation, consent, native pickers, inline errors, sticky submit, loading/submitting/success states from `product brief.md` §6.1).
- **No authentication:** neither route reads `lce.token`, redirects to `/login`, mounts dashboard chrome, or calls admin endpoints. Public API calls use no `Authorization` header.
- No redirect from QR URL to another route. The page is the form.

### 6.2 Multilingual/UX copy requirements

- Remote/offline queue confirmation (exact): `Saved on this device. We'll send it as soon as you're back online.`
- Successful submission (exact): `Thank you — the admissions team has your details.`
- Paused QR screen: calm message that this QR code is no longer active and to ask the admissions team for the current code; no form fields.
- Unknown campaign/QR: friendly not-found screen; no retry loop.
- Offline with no cached form: honest “Connect to the internet once to load this form” screen with Retry; never render a fabricated/blank form.
- Sync indicator: subtle `Waiting to send` → `Sending…` → `Sent`/success; never show success before the server confirms.

### 6.3 Offline-capable PWA (no new dependencies)

- Hand-write a service worker scoped only to the public form: e.g. `apps/web/public/f/sw.js` registered from public form pages with `scope: "/f/"`. Never intercept/cache `/dashboard`, `/login`, `/api/auth`, `/api/leads`, or admin APIs.
- **Cache strategy:**
  - `_next/static` and public font assets under the `/f/` scope: cache-first (immutable hashed files).
  - Public form navigations (`/f/q/...`, `/f/<id>`): network-first, fall back to the cached HTML shell for that path; if none, offline-unavailable screen.
  - Never serve stale admin data; SW only handles public scope.
- **Manifest/metadata:** add a web app manifest and public-route metadata/theme colour so mobile browsers treat the form as a lightweight web app. Do not require installation or show an install gate.
- **First-load limitation (must be stated honestly):** a phone that has never loaded the form and has zero connectivity cannot fetch HTML/JS/schema from the internet. Offline resilience means once a form has loaded successfully on that device, the shell, form definition, and outbox continue working through connection loss and reloads. There is no way to make a brand-new scan work with no network at all from a QR alone; do not promise otherwise. Operational guidance: keep event devices online for first load; the form becomes offline-tolerant thereafter.
- Registration must be idempotent, fail silently to normal network operation, and be tested in a production-like build (service workers are restricted/unreliable in some dev/hot-reload setups).

### 6.4 IndexedDB cache and outbox

Two object stores in one versioned DB (e.g. `lce-public`, version 1):

**`formCache`** — key `cacheKey` (`qr:<token>` or `campaign:<id>`):

```ts
{
  cacheKey: string;
  campaignId: string;
  qrToken: string | null;
  campaignName: string;
  fields: FieldDefinition[];
  qrLabel: string | null;
  updatedAt: string | null;
  fetchedAt: string;
}
```

- On load: fetch definition network-first when online; on success save and render. On network failure/5xx, fall back to matching cache entry. If cache is stale, still render offline with a subtle stale notice only if needed; never block filling the form.
- If the online definition says QR is paused/410, do not serve the cached active form online; show paused screen and keep cache for any already-queued outbox items. (Queued submits remain valid server-side.)
- If schema changed online, update cache; if offline old schema and a queued submit receives a validation 400, keep the outbox entry as `needs_attention` and show a clear message to reopen the form and review — do not silently drop the student's data.

**`outbox`** — key `client_uuid` (UUID generated once with `crypto.randomUUID()` before first attempt):

```ts
{
  client_uuid: string;
  campaignId: string;
  qrToken: string | null;
  data: Record<string, unknown>;
  createdAt: string;
  state: "queued" | "needs_attention";
  attempts: number;
  lastAttemptAt: string | null;
  lastError: string | null;
}
```

- **Single source of truth for pending submissions.** Same `client_uuid` is reused for every retry and replay so server idempotency prevents duplicates.
- **Submit flow:** validate client-side → create `client_uuid` → try `POST /api/public/campaigns/:id/leads` with `{ client_uuid, data, qr_token? }`.
  - `201` or `200` duplicate: confirmed. Remove from outbox if present; clear form; show success confirmation.
  - Network failure, offline, timeout, `5xx`, or `429`: save/keep outbox entry, show the exact offline-queued confirmation; `429` retries later, respecting `Retry-After` when available. If online, still show subtle `Waiting to send`/`Retry now`.
  - `400` validation (including invalid token): keep outbox entry only if it was a queued/network retry where data cannot be safely discarded; surface actionable inline error/message; for initial online submission show field errors and do not queue. Never treat as sent.
  - `404` campaign/QR missing: do not pretend success; show unavailable/needs-attention state; keep local data for recovery rather than silently deleting it.
- **Auto-sync:** trigger single-flight sync on app load (public form), browser `online` event, `visibilitychange` when visible, periodic retry with capped exponential backoff while pending, and a real `Retry now` button when online/pending. Use `navigator.onLine` only as one hint — actual fetch outcomes decide status. Do not run concurrent sync loops for the same entry. Optional Background Sync API can be a progressive enhancement, never the only mechanism.
- **Confirmation cleanup:** after confirmed sync, remove the outbox record, update the visible confirmation to the success message, and show a subtle sent state. Do not leave PII in the outbox after confirmation. No PII in console logs, URLs, service-worker caches, or analytics.
- **Privacy note:** pending submissions are stored locally on the student's device until sent. The form/offline copy should make this clear; clear data after confirmation.
- **Shared-device handling:** each submit uses its own UUID; pending entries must not overwrite each other. If multiple entries exist, show a pending count with real retry status if the UI exposes it; never fake a queue.

### 6.5 Success/idempotency edge cases

| Scenario | Required behaviour |
| --- | --- |
| Online submit succeeds | One lead row; success message; no outbox entry |
| Request reaches server but response is lost | Client queues same `client_uuid`; retry returns `200` existing lead; no duplicate; success |
| Offline submit then reconnect | Queued confirmation; auto-sync sends same UUID; one row; QR lead count increments once |
| Duplicate replay after success | Same `client_uuid` returns existing lead; no new `lead:created`, no count change |
| QR paused after form cached, then offline submit syncs | Server accepts valid token scoped to campaign for queued data; lead attributed; no new online form loads while paused |
| QR token belongs to another campaign | Submit rejected `INVALID_QR_TOKEN`; never attributes |
| Campaign deleted (must have zero leads) | Its QR URLs return not-found/unavailable; no cached page pretends to submit |
| Two different students on same device offline | Separate `client_uuid` entries both sync; no overwriting |

---

## 7. Page Structure, Content, and Design

### 7.1 Page shell

- Server page `apps/web/src/app/dashboard/qr/page.tsx`: wraps client `QrCodesView` in `<Suspense fallback={<QrCodesSkeleton />}>`, keeps `export const instant = false;`; add `apps/web/src/app/dashboard/qr/loading.tsx`.
- Existing shell/sidebar/topbar remain unchanged; QR Codes is the active nav item; topbar title `QR Codes`.
- `PageHeader`: overline `QR CODES`, h1 `QR Codes`, description `Every campaign QR code, stored for re-download, with the leads each one brought in.` (or keep the existing description plus helper line; pick one and keep consistent). Right side: `Print current QRs` primary button (pure white, black text, `Printer` icon), disabled when no active current QRs or while loading/error; a short helper/tooltip explains when disabled. Only one primary button on the page.
- Right side also shows existing `LivePill` connected to real socket state (with existing refresh/reconnect convention if applicable).
- Client loads `GET /api/qr-codes` (token from `getToken`; 401 → clear + `/login`; network error → error state with Retry; abort/stale guards). No campaign-page-derived fake counts or browser-generated gallery QRs.

### 7.2 Summary strip (real, non-chart)

One glass strip with three compact cells, all computed from the fetched real list:

1. **Campaigns with QR codes** — number of distinct campaigns in list (or all campaigns if endpoint returns all; ensure every campaign has a QR after backfill/creation).
2. **Stored QR codes** — total rows including active previous and paused versions.
3. **Leads via QR** — exact sum of `leadCount` across listed QR codes, labelled clearly “all QR codes”; does not include unattributed/direct/pre-feature leads. If any QR artifact/count failed to load, show error state rather than a partial misleading total.

No charts, scan counts, scores, statuses, conversion rates, funnels, date filters, or fake trend arrows.

### 7.3 Campaign groups and QR cards

Order groups by campaign newest first (matching `GET /api/campaigns` order; API list is stable). Each group is a glass section with:

- **Group header:** campaign name (h2, wraps safely), formatted created date optional helper, real campaign link `Open campaign` → `/dashboard/campaigns/<id>` (direct), and a secondary glass action `New QR code` (opens create dialog for this campaign). When a campaign has no QR rows (should be none after backfill): show per-campaign inline “No QR code yet” + `Create QR code` real action, never fabricate one.
- **Current QR card** (`is_primary = true`): the main card, layout:
  - White `.qr-tile`-style tile containing the **stored PNG** preview (fetched via authenticated artifact endpoint as blob/object URL; ~132–180px; skeleton while loading; inline error + Retry if fetch fails). `alt` describes campaign + label; no text baked into the QR.
  - Label (`Main QR`, custom), status pill `Active` or `Paused` (text + colour, not colour alone), `Current` pill.
  - Created date; `Leads via this QR` with the exact large integer `leadCount`; secondary line `Last lead <formatted date>` or `No leads yet`. Make clear this is leads, not scans.
  - Public URL in a truncated, copyable read-only field (`qr.publicUrl`, full value in `title`), e.g. `https://…/f/q/<token>`.
  - Actions grid (2×2 or wrap; ≥40px targets):
    - **Download PNG** — always enabled (active or paused). Fetches authenticated artifact bytes, downloads with deterministic filename (e.g. `qr-<campaign-slug>-<label-slug>-<token>.png`); object URL revoked after. Loading/disabled state while fetching; error toast on failure; no navigation.
    - **Print sheet** — enabled only when active. Prepares single-QR print sheet and opens browser print dialog. Disabled paused with explanation.
    - **Copy link** — copies `qr.publicUrl` to clipboard; real success/failure feedback (`QR link copied` / error toast); no navigation. Paused can still copy but helper warns it is paused, or disable if product prefers; if kept enabled it must actually copy.
    - **Open form** — real anchor to `qr.publicUrl` (`target="_blank" rel="noopener noreferrer"`) only when active and public form route exists; disabled otherwise. No fake modal.
  - Optional secondary `Make current` not needed on current card.
- **History list** (same campaign, all non-primary rows, always discoverable — do not hide behind an unlabeled icon): heading `QR code history (N)` (or `Other QR codes (N)`); compact rows with thumbnail, label, `Active`/`Paused` pill, created date, `N leads via this QR`, last lead if any, and actions:
  - `Download PNG` always; `Print`, `Copy link`, `Open form` per active rules; `Make current` for active non-primary rows; `Pause`/`Reactivate` with confirmation for pause. Use labelled icon+text buttons with accessible names including campaign/label; on mobile they wrap without overflow. This is the entry point to re-download previous QRs.
  - Paused rows explain `Paused — new scans will not open the form` and `Reactivate` restores them.
  - Show `View leads` link (direct `/dashboard/leads?qrCodeId=<id>`) on both current and history rows when count > 0 (can be shown at 0 too; leads empty state should be meaningful).
- Counts are never rendered as `0` while loading/failed; if list fetch fails show page error/Retry. Artifact load failure affects only that tile with Retry; actions requiring artifact disabled until loaded, Copy/Open can still work from metadata.

### 7.4 Create QR dialog

- Opened by campaign group `New QR code` (and empty campaign fallback). Use shared `Modal` conventions (focus trap, Esc/backdrop close, labelled title).
- Fields: **Label** (required text input, trim, 1–80 chars, client validation + server errors inline; default `Main QR` for first / `QR code N` for subsequent), checkbox **Make this the current QR** (default checked). Helper copy: `Previous QR codes stay stored and active so printed codes keep working. You can pause them at any time.`
- Submit real `POST /api/campaigns/:campaignId/qr-codes`; button disables/loading; double submit prevented; preserves input on error; 401 handling. On success close dialog, add/refetch list, toast `QR code created`, and fetch its artifact for preview. `New QR` creates a new stored version, not a replacement/deletion.

### 7.5 Print sheets

- Implement page-owned print DOM/CSS (do not reuse `.campaign-print-sheet` blindly; add `.qr-print-sheet` rules and keep dashboard print CSS isolated). Use a hidden print container rendered during printing; set selection, wait for required artifact images/object URLs, then call `window.print()`; restore/clear selection after `afterprint` or timeout.
- **Single sheet:** campaign name, QR label, large stored QR (≥240px print / ~60mm, crisp from 1024px PNG), `Scan to open the public form` (or product-approved instruction), readable short URL with token as fallback, no dashboard chrome. A4, `@page { size: A4; margin: 16mm; }`, black-on-white high contrast, page-break rules so content does not split. Active only.
- **Print current QRs:** one sheet per campaign's active primary QR, each starting a new page; fetch all required artifacts first; if any fail, report clearly and do not print partial silent output. Disabled if none.
- Print output must never include buttons, glass backgrounds, hidden history rows, or inactive codes unless individually selected (and paused print is disabled).

### 7.6 Page states

- **Loading:** page header + summary skeleton + two card skeletons; no layout jump; no fake QR image.
- **Empty (no campaigns):** real `EmptyState` with `QrCode` icon, honest copy that QR codes appear once a campaign exists, primary CTA → `/dashboard/campaigns#create-campaign` (direct route/focus convention from Campaign spec). No dead demo cards.
- **Error:** if list/API fails, honest glass error state with `Retry`; do not show empty state before first response; 401 → login.
- **Campaign with no QR (edge only):** per-campaign create CTA, no invented code.
- **Artifact load failure:** tile error + `Retry`; card metadata remains; Download disabled with explanation until artifact available.
- **Action errors:** toasts/inline messages for clipboard, generation/fetch, pause/reactivate, create; no optimistic fake success on failed requests. For pause/reactivate use existing `ConfirmDialog` pattern with clear Cancel/Confirm; never delete history on pause.
- **Reduced motion:** only subtle existing animations; no looping/attention-grabbing QR animation; respect `prefers-reduced-motion`.

### 7.7 Responsive and accessibility

- Desktop 1440×1000: cards/group content balanced without stretching QR tiles; history rows readable; summary strip aligned. Mobile 390×844: single-column cards, QR preview centred, actions wrap 2×2 or stack; no horizontal body overflow; dialogs fit and scroll; long campaign names/labels/URLs wrap/truncate safely; URL never widened out of viewport.
- Every interactive control keyboard reachable and uniquely named, e.g. `Download PNG for Main QR of Open Day — Lagos 2026`; history rows are lists/rows with text counts (not colour-only). Headings `h1` (page) → `h2` (campaign) → `h3` (QR label); status pills have text. QR images have meaningful `alt`; decorative icons hidden. Focus-visible ring, modal focus trap/return, touch targets ≥40×40px.
- `Print`/print container is hidden on screen and hidden from accessibility tree as appropriate; print styles remain legible in grayscale.

### 7.8 Files to create / modify (implementation plan, after approval)

**DB**
- New migration under `db/migrations/` for `qr_codes` + `leads.qr_code_id`.
- Possibly extend migration docs/readme only if needed; never edit existing migrations.

**Shared**
- `packages/shared/src/index.ts`: QR DTO/schemas, submission `qr_token`, additive `LeadDTO` fields; update exports/types.

**API**
- `apps/api/package.json`: add approved `qrcode` + `@types/qrcode`; add `qr:backfill` script; update test file list for new tests.
- `apps/api/src/config/env.ts`: `PUBLIC_URL` validation + `.env.example`.
- `apps/api/src/lib/qr-codes.ts`: token/URL generation, artifact generation, checksum, DB queries, serialization, transactional lifecycle helpers.
- `apps/api/src/routes/qr-codes.ts`: admin list/create/artifact/patch routes.
- `apps/api/src/routes/public-campaigns.ts`: `GET /api/public/qr/:token`, optional `qr_token` submission attribution, public error mapping.
- `apps/api/src/routes/campaigns.ts`: atomic default QR creation on campaign POST (same response shape); deletion cascade behaviour.
- `apps/api/src/routes/leads.ts`: `qrCodeId` filter, joins/labels on list/export, `QR code` export column.
- `apps/api/src/app.ts`: mount `/api/qr-codes`.
- `apps/api/src/scripts/backfill-qr-codes.ts`: idempotent backfill.
- `apps/api/tests/`: new QR/attribution/public offline replay tests; update campaign/leads/export/realtime tests for additive fields and env.

**Web (dashboard QR)**
- Replace `apps/web/src/app/dashboard/qr/page.tsx`; add `loading.tsx`.
- New `apps/web/src/components/qr/*`: view, summary, campaign group, current card, history row, create dialog, print sheets, hooks.
- Extend `apps/web/src/lib/api.ts`: `QrCodeDTO`, list/create/update/artifact fetch helpers, token/public URL helpers, download filename helper, failure handling consistent with `ApiError`.
- `apps/web/src/app/globals.css`: gallery/card/history/print styles; keep existing print CSS intact or scope safely.

**Web (public form + offline)**
- `apps/web/src/app/f/q/[token]/page.tsx`, `apps/web/src/app/f/[campaignId]/page.tsx`.
- `apps/web/src/components/public/PublicForm.tsx` + field renderers and states.
- `apps/web/src/lib/offline/db.ts`, `outbox.ts`, `sync.ts` (IndexedDB helpers, retry/single-flight sync).
- `apps/web/public/f/sw.js` service worker; manifest/metadata.
- Public-form styles consistent with product brief, mobile-first.

**Web (integration convergence)**
- `apps/web/src/components/overview/ShareCard.tsx`, `apps/web/src/components/campaigns/CampaignQrPanel.tsx`, `apps/web/src/components/campaigns/CampaignCard.tsx`: use the campaign's active primary persisted QR for display/copy/download/open; if none or failed, show honest unavailable state rather than generating a different unattributed QR. Existing `publicFormUrl` direct helper may remain for explicit direct links, but QR-bearing UI must use stored `publicUrl`/artifact and attribution.
- `apps/web/src/app/dashboard/leads/*` / relevant lead components: honor `qrCodeId` URL filter, show QR source chip/column in drawer, keep existing filters/pagination/export intact.
- Do not alter login, shell, credentials, scoring/status, or unrelated pages.

---

## 8. Cross-Page Routing & Connections

| From | Action | Direct target / behaviour |
| --- | --- | --- |
| Sidebar | `QR Codes` | `/dashboard/qr` (already direct) |
| Overview `ShareCard` | `All QR codes` | `/dashboard/qr` (already direct) |
| Overview `ShareCard` / Campaign detail QR panel / Campaign card | Open form / copy / download QR | Use primary active persisted QR's `publicUrl` (`/f/q/<token>`) and stored artifact; never generate a conflicting client QR |
| QR group header | `Open campaign` | `/dashboard/campaigns/<campaignId>` |
| QR card / history row | `Open form` | `qr.publicUrl` → `/f/q/<token>` directly in new tab; no auth/redirect/intermediate page; only when active |
| QR card / history row | `View leads` | `/dashboard/leads?qrCodeId=<uuid>` direct; Leads applies filter and shows chip |
| QR page empty state | Create campaign CTA | `/dashboard/campaigns#create-campaign` directly, same focus handling convention |
| Campaigns empty/created | New campaign | `POST /api/campaigns` creates campaign + primary QR; QR appears after refresh/navigation at `/dashboard/qr` |
| Public direct form `/f/:campaignId` | Submit | Works anonymously, no QR attribution (`qr_code_id = null`) |
| Public QR form `/f/q/:token` | Submit | Works anonymously; submits `qr_token`; attributed to QR; `/dashboard/qr` live count increments |

No route aliases/redirects for `/f/q/:token`; the QR payload URL is the rendered form route. Keep `publicFormUrl(campaign.id)` for direct form links only where explicitly intended and label/share correctly; do not expose a QR that silently routes to the unattributed direct URL.

---

## 9. Approval Gates and Open Decisions

This spec intentionally does **not** execute any of the following. Obtain explicit user approval before implementation:

1. **DB migration approval:** add `qr_codes` table + `leads.qr_code_id` + indexes/constraints.
2. **API contract approval:** new admin QR endpoints; public `GET /api/public/qr/:token`; additive `qr_token` submission field and QR attribution; additive `LeadDTO` fields; `GET /api/leads?qrCodeId=`; export extra `QR code` column.
3. **Dependency approval:** add `qrcode` + `@types/qrcode` to `apps/api` (matching web versions); no other new packages.
4. **Configuration approval:** add `PUBLIC_URL` to API env validation and `.env.example`; production requires a stable HTTPS canonical origin. Align `NEXT_PUBLIC_PUBLIC_URL` docs/values with it.
5. **Behaviour approval:** campaign creation automatically creates a primary QR in the same transaction; backfill script creates primary QR for existing campaigns; old leads are not attributed retroactively (seeded campaign shows 0 QR leads for its 10 pre-existing leads).
6. **Lifecycle approval:** new version defaults to primary while old versions stay active; pause/reactivate; old active QR can be made current again; artifacts immutable even if the public domain changes.
7. **Public form/offline scope approval:** Gate 4 public UI at both `/f/q/:token` and `/f/:campaignId`, service worker scoped to `/f/`, IndexedDB cache/outbox, no install requirement.
8. **Integration approval:** converge existing ShareCard/CampaignQrPanel/CampaignCard QR rendering on persisted primary QR; add Leads QR source visibility/filter; update affected API/export tests.
9. **Client-token rejection behaviour:** unknown/mismatched `qr_token` → `400 INVALID_QR_TOKEN`; paused-but-valid token accepted for queued submissions; paused token blocked for new online form loads (`410 QR_INACTIVE`).

If approval is partial, implement only approved layers and keep the QR page honest about unavailable items; never substitute browser-only QR generation for stored history or invent attribution.

---

## 10. Testing & Verification Requirements

### 10.1 Static checks

Run and pass (after approval/implementation):

```bash
npm run typecheck -w @lead-capture/shared
npm run typecheck -w @lead-capture/db
npm run typecheck -w @lead-capture/api
npm run typecheck -w @lead-capture/web
cd apps/web && npx eslint .
# API tests using the separate test DB (`npm test -w @lead-capture/api`)
```

Also verify:
- `rg -n "instant = false" apps/web/src/app/dashboard/qr/page.tsx` passes.
- No mock QR arrays/fake counts, no client regeneration for gallery/history, no admin routes inside `/f/` SW cache, no PII in QR payload/service-worker caches/console logs.
- `git status`/`git diff --stat` confirm only intended files changed; no commit, no credential edits, no applied-migration edits.

### 10.2 API / DB integration tests (real Postgres test DB)

Add tests covering at minimum:
1. Migration up/down sanity (or test DB setup) and constraints (label/token/one-primary/primary-active).
2. Campaign creation creates a primary QR with stored PNG/SVG; artifact bytes are non-empty, PNG signature valid, checksum matches; `PUBLIC_URL` used in payload.
3. `GET /api/qr-codes` returns all versions, exact per-QR counts, `lastLeadAt`, and paused codes; no N+1 reliance; auth required.
4. Artifact endpoint returns identical stored bytes across repeated downloads and after other QR creation/campaign edits; format support; auth/404/400 cases.
5. New version defaults primary and old remains active; make-primary transaction; pause auto-promotes fallback/clears primary; reactivate; cannot promote paused; counts/history unchanged by pause.
6. Public `GET /api/public/qr/:token`: active 200, paused 410, unknown 404, no auth required; direct `/api/public/campaigns/:id` unchanged.
7. Submit with no token → `qr_code_id null`; with valid token → stored attribution, 201 event with `qrCodeId`/`qrLabel`; wrong-campaign token → 400 and no lead; unknown token → 400; paused valid token accepted for queued replay; duplicate `client_uuid` across retries → one row, 200 existing, source unchanged, no second event.
8. Lead list `qrCodeId` filter + additive fields; export includes `QR code` label / direct value in correct column.
9. Backfill idempotent, generates for existing campaigns only, leaves old leads unattributed; running twice creates no duplicates.

### 10.3 Browser/Playwright verification

Use Playwright outside repo (`/tmp/opencode/verify-qr.mjs`), Chrome executable `/usr/bin/google-chrome`, headless flags `--no-sandbox --disable-webgl --disable-webgl2 --disable-3d-apis --disable-gpu`; login via real API + set `localStorage["lce.token"]` or UI. Save screenshots under `/tmp/opencode/shots/`; scripts outside repo. Test desktop **1440×1000** and mobile **390×844**. Restart dev servers if needed (`npm run dev`, log `/tmp/opencode/lce-dev.log`). Test public flows in a fresh browser context with no admin token.

1. **Gallery load (seeded campaign)**
   - `/dashboard/qr` shows real summary and **Open Day — Lagos 2026** group with one persisted primary QR, label, created date, `10 leads`? No — seeded pre-existing leads are unattributed, so expect **0 leads via this QR**, `No leads yet`, honest helper/total. Confirm no fake counts and no browser-only QR array. Verify QR preview loads from authenticated artifact endpoint; no console errors (except pre-existing favicon 404 if any) and no failed real requests.
   - Stored artifact persistence: record `artifactSha256`, download PNG via UI, verify valid PNG and filename; create second version, confirm first stays listed and its re-download bytes/hash are identical (not regenerated differently).
2. **Create version, history, lifecycle**
   - Create new QR with label + default `makePrimary` checked → real `POST`, new card becomes current, old moves to history and remains **Active**; counts separate. Create another with `makePrimary` unchecked → remains non-primary active; `Make current` switches primary; verify one primary per campaign in UI/API.
   - Pause a previous QR with confirm → status `Paused`, Download still works and bytes unchanged; `Print`/`Open form` disabled; new online open of its URL shows paused screen. Reactivate → becomes usable; if no active primary, primary invariant upheld. Existing historical leads stay counted.
   - Label validation: empty/whitespace rejected, 80-char max works, >80 rejected inline/server; double-click submits once; API 500 preserves input and shows error; retry works.
3. **Direct scan form + anonymous flow**
   - Open the current QR's `publicUrl` in a fresh incognito context: lands directly on `/f/q/<token>` showing the campaign form, no `/login`, no dashboard chrome, no redirect chain, no Authorization header. `Open form` UI action opens that exact URL.
   - Copy link writes exact `qr.publicUrl`; failure path shows honest error. `View leads` goes to `/dashboard/leads?qrCodeId=<id>` and shows only that QR's leads with clearable `QR: <label>` filter (once test leads exist).
   - Direct `/f/<campaignId>` still renders the form with no QR attribution; its submission must not increment any QR count.
4. **Attribution and realtime**
   - Submit valid lead through `/f/q/<token>` → real `POST` includes `qr_token`; 201; fresh browser lands on success copy; QR page count increments **0→1** live once via `lead:created` without reload; `lastLeadAt` updates. A second different submission increments to 2. Reload/reconnect reconciles no duplicates.
   - Confirm DB/API attribution: lead DTO has `qrCodeId`/label; direct submission has null and does not count; different QR's count only increments for its own token.
   - Duplicate/replay: POST same `client_uuid` twice directly (or replay after simulated lost response) → one lead, one count, second response 200 existing.
   - Do not delete/mutate the seeded campaign or its real 10 leads. Create a temporary campaign for destructive/live tests and report any test data left behind (campaigns with leads cannot be deleted; clean up zero-lead temp campaigns only). If live data is created for the seeded campaign, report it; preferably use a temp campaign.
5. **Offline/PWA end-to-end (production-like build preferred)**
   - In a fresh browser context, load the QR form online and wait for service worker ready + form definition cached. Go offline (`context.setOffline(true)`), reload the page (and/or navigate same URL): cached shell + form render (not browser offline error). Fill valid data and submit → **no** immediate success; exact offline copy `Saved on this device. We'll send it as soon as you're back online.` appears; IndexedDB `lce-public.outbox` has one entry with `client_uuid`, campaignId, qrToken, data.
   - Go online → auto-sync (without manual reload if possible) → server gains exactly one lead with attribution; outbox cleared; UI reflects sent/success; QR count increments once; no duplicate on later refresh.
   - Simulate response-lost/retry: with one outbox entry, send same `client_uuid` once before reconnect/retry or use Playwright route to drop response; verify idempotent single row/count.
   - Offline first-ever visit in a brand-new context → honest offline/unavailable screen with Retry, only when the SW/cache has nothing; app does not show a blank/fake form. If service worker is unavailable in dev, report it and verify on production build.
   - Paused QR online shows paused screen; cached offline queued submit for paused-but-valid token is accepted (per lifecycle rule); invalid/mismatched token rejected with no attribution. Schema-changed offline 400 keeps outbox as `needs_attention` and shows clear message.
   - Check service worker scope: dashboard/admin APIs are not cached; offline dashboard shouldn't be served by public SW.
6. **Print**
   - Emulate print media (`page.emulateMedia({ media: "print" })` / screenshots): single sheet shows campaign name, label, large QR, instruction, URL; dashboard chrome/summary/history/buttons hidden; one page; paused QR print disabled and never included. `Print current QRs` emits one sheet per campaign's active primary; if zero eligible, button disabled; artifact fetch failure reports error instead of partial silent print.
7. **Empty/error/mobile/a11y**
   - Empty campaigns: real empty state CTA → `/dashboard/campaigns#create-campaign` and form focus (use approved empty-state setup or intercept with empty successful response; report approach; do not delete seeded campaign).
   - API 500 on list → honest error + Retry; 401 → token cleared + `/login`; artifact 500 → tile Retry, downloads disabled; slow list → skeleton, no empty flash.
   - 390px: no horizontal overflow (`document.documentElement.scrollWidth <= window.innerWidth`), cards/history/actions wrap, URL truncates safely, modal fits/scrolls, touch targets adequate, screenshots.
   - 1440px: balanced layout, screenshots.
   - Keyboard-only: tab order, create modal focus trap/Esc/return, pause confirm Cancel/Confirm, unique accessible names, copy/download/open reachable; screen-reader headings/status text/alt text; reduced-motion has no motion-dependent content.
8. **Static hygiene**
   - Grep for leftover placeholder references in `dashboard/qr`, no client-side QR generation in gallery/history, no `Open form` pointing to nonexistent routes, no new unapproved deps, no commits. Confirm `instant = false` and no changes to existing migrations/credentials. Report screenshots/scripts paths and any test data left behind.

### 10.4 Definition of done checklist

- [ ] Approval gates in §9 explicitly approved before backend/schema/dependency work.
- [ ] Migration creates `qr_codes` + nullable `leads.qr_code_id` with constraints/indexes; existing migrations untouched; DB up/down or migration checks pass.
- [ ] Every campaign has a persisted QR (new creation atomic; existing campaigns backfilled idempotently); existing leads remain honestly unattributed.
- [ ] Server generates and stores exact PNG (1024px, EC M, quiet zone 4) + SVG + checksum + canonical URL from `PUBLIC_URL`; downloads serve stored bytes, never regenerate.
- [ ] Gallery lists all campaigns and all QR versions (current, active previous, paused), with real labels/dates/URLs and exact per-QR lead counts + `lastLeadAt`.
- [ ] Create version, make current, pause/reactivate follow transactional lifecycle rules; old codes remain stored/downloadable; one active primary invariant holds.
- [ ] Real actions: authenticated artifact preview, re-download previous PNG with deterministic filename, Copy link copies `qr.publicUrl`, Open form opens direct `/f/q/<token>` only when active, single-sheet and all-current printing work with clean print CSS.
- [ ] No fake QRs, fake counts, scan metrics, dead buttons, or invented history; loading/empty/error/401/artifact-error/retry states honest.
- [ ] Public form `/f/q/:token` + `/f/:campaignId` render directly, anonymously, no redirect/login/dashboard chrome; dynamic schema/validation/consent; paused/unknown/offline-uncached states correct; cannot be opened as active when paused.
- [ ] Submission attributes valid QR token to `leads.qr_code_id`; wrong-campaign/unknown tokens rejected; direct submissions unattributed; duplicate retries idempotent with unchanged source; `lead:created` carries QR fields and increments counts once.
- [ ] Offline works after first successful load on the device: scoped SW caches public HTML/assets, IDB caches form definition, outbox queues on network/5xx failure with exact queued copy, auto-sync on reconnect/load/visible, clears after confirmed, never shows success while queued, handles lost-response replay, schema-change needs-attention, paused-valid-token replay, and first-ever-offline limitation honestly.
- [ ] Leads page honors `qrCodeId` filter + source indicators; export includes `QR code` column; QR `View leads` lands filtered directly; no unrelated Leads behaviour regressions.
- [ ] Existing ShareCard/CampaignQrPanel/CampaignCard QR surfaces use the persisted primary QR (`publicUrl`/artifact) so all displayed codes match and attributed counts; direct `publicFormUrl` is not silently used for QR images.
- [ ] Real-time counts update once and reconcile on reconnect/refresh; 401 redirect; abort/stale safe; no skeleton flash on live updates.
- [ ] Routing matrix verified with no intermediate redirects/aliases; sidebar/topbar active states correct.
- [ ] 1440×1000 and 390×844 pass no overflow; accessibility/keyboard/reduced-motion/print checks pass.
- [ ] Static checks and tests pass; `export const instant = false;` preserved; changes uncommitted; screenshots/scripts outside repo; any test data documented.

---

## 11. Known Pitfalls / Notes

- **Do not implement only the QR page against client-side QR generation.** That would show codes that are not stored, have no history, and produce unattributed leads — the exact opposite of the request. Approval for §9 is the real starting gate.
- **Seeded campaign's 10 existing leads are not QR leads.** After backfill, expect 0 leads for its new QR until new submissions occur. Do not “fix” this by assigning old leads.
- **`PUBLIC_URL` vs browser origin.** Server-generated QR payloads must not depend on `window.location.origin`. Set and align the canonical public origin; a domain change makes old stored QR artifacts stale by nature — generate new versions, never mutate old artifacts.
- **`client_uuid` is the idempotency key, not a per-attempt ID.** Generate once, persist with outbox, reuse on every retry/reconnect. Server duplicate response must leave original `qr_code_id` untouched.
- **Dropped response is the classic duplicate trap.** Treat network error as queued even if the server actually inserted; replay returns 200 existing and must remove the outbox after confirmation, never create a second lead/event/count.
- **Do not auto-delete outbox on 400/404/410/5xx.** Distinguish retryable (network/timeout/5xx/429) from validation/permanent errors; never discard a student's data silently. Keep a recovery/needs-attention path.
- **Offline first load is impossible without any prior cache.** A QR code carries only a URL. Be explicit in product copy/tests; never fake an offline form on a fresh offline device.
- **Service worker scope/cleanup.** Register at `/f/` scope, cache only public assets/form routes; never cache authenticated `/api/leads`, `/api/campaigns`, `/api/auth`, `/dashboard`. Update/activate logic should avoid stale mixed HTML/JS; test production-like build.
- **Auth on artifact endpoint.** `<img src="/api/qr-codes/...">` cannot send Bearer token; fetch blob with token, create/revoke object URLs. Do not put admin JWT in URLs.
- **Stored bytes, not instant regeneration.** Old version's payload/URL/PNG/SVG are immutable; checksum verifies downloads. Do not call `QRCode.toDataURL` in gallery/history.
- **Print CSS interactions.** Existing `.campaign-print-sheet` rules target the campaign detail sheet; scope new `.qr-print-sheet` rules so print output shows only selected sheet(s), hidden print containers stay hidden on screen and accessible-wise, and browser pagination works for “print all”.
- **One primary invariant.** Partial unique index + lifecycle transactions: pausing a primary must promote fallback or clear primary; promoting only active; new `makePrimary` demotes old. Never allow two primary rows or a paused primary.
- **Counts reload and live merge.** Don't double increment on socket + refresh; dedupe by lead id/clientUuid; merge refetched exact counts after reconnect without skeleton flash. Ignore unknown QR ids safely.
- **Existing QR panels/cards must converge.** If they keep generating `/f/<campaignId>` QRs client-side, scans from those surfaces won't attribute and the “leads via QR” counts will undercount. Update them in the same approved integration pass (or clearly do not expose attribution claims until they are converted).
- **URL/token privacy.** The token is an opaque routing key, not authentication; the form is intentionally public. Still do not expose lead data/counts through public GETs. Validate token belongs to the campaign on submit; never trust client-supplied `qr_code_id` directly.
- **`qrcode` margin.** Old client code used `margin: 1`; stored/printed codes need quiet zone 4 and 1024px PNG for reliable scanning/printing. Match option semantics when generating SVG/PNG.
- **Migrations and tests.** Existing test script explicitly lists test files; add new test file(s) only with approval. Existing export test likely expects 15 columns; account for the new `QR code` column explicitly. Never edit applied migrations or run destructive checks against the seeded/dev data without care.
- **Preserve Next Cache Components validation.** Keep `export const instant = false;` on the dashboard QR page and follow the server-page/Suspense/client-view pattern. Do not add `"use client"` to the route page if using that pattern.
- **Leave credentials, unrelated pages, and git state alone.** Do not commit; do not modify admin credentials, scoring/status, analytics, or unrelated campaign/leads behaviour.

---

## 12. Handoff Summary

Build a full-stack QR system, not a gallery mock: persist immutable QR versions (token, canonical `/f/q/:token` URL, PNG + SVG bytes, label, active/primary state) in Postgres; attribute each new lead to the QR it came from; show exact per-QR lead counts and history with re-download/print/copy/open actions; open the public form directly without authentication; and make the public form offline-tolerant after first load with a scoped service worker, cached schema, and UUID-keyed IndexedDB outbox with automatic idempotent replay. Approval is required for the migration, API contracts, server `qrcode` dependency, `PUBLIC_URL`, backfill, lifecycle behaviour, public form/PWA scope, and convergence of existing QR surfaces. No code or schema changes are made by this spec; no commits.
