# Offline Submission Queue & Workbox Background Sync — Master Build Spec

**Feature:** Durable offline public-form submissions replayed by a scoped service worker
**Public routes:** `/f/q/:token` and `/f/:campaignId`
**API:** `POST /api/public/campaigns/:campaignId/leads`
**Status:** Build spec only. No application code, schema, environment, dependency, or credential changes have been made.
**Date:** 2026-12-26
**Workspace:** `/home/moses/projects/lead-capture-engineV0`

---

## 1. Mission

Make the existing offline submission flow survive the page being closed or suspended, so a student's queued form submission is sent automatically when connectivity returns — not only while the form tab remains open.

The feature must:

1. Keep the existing IndexedDB outbox (`lce-public/outbox`) as the **single durable source of truth** for pending submissions.
2. Use **Workbox Background Sync** in the existing `/f/` scoped service worker to wake and replay that outbox in the background, with the same `client_uuid` idempotency key on every attempt.
3. Preserve all current offline behaviour: cached form shell/definition, queued confirmation, `Retry now`, foreground triggers on load/online/visibility/backoff, paused-token replay, `needs_attention` recovery, and clear-after-confirmation privacy.
4. Never create a second hidden queue of submission payloads in Workbox's internal store, never show success before server confirmation, never silently drop a queued student's data, and never cache admin/auth routes or responses.
5. Stay honest about platform limits: Background Sync is progressive enhancement; browsers without it retain the existing page-open retry behaviour.

### 1.1 Why this is a full-stack change in the client/PWA layer

The public API already provides the required server contract: idempotent `client_uuid` insert, validation, paused-token acceptance for queued replay, rate-limit `Retry-After`, and `lead:created` only on new rows. The gap is client-side durability and background execution:

- Current `PublicForm.handleSubmit` tries the network first and only writes to IndexedDB after a retryable failure. Closing the page mid-request can lose the submission.
- Current `sw.js` only caches GET pages/assets. It registers no Background Sync tag and has no `sync` event handler.
- Current `sync.ts` is page-memory single-flight only (`inFlight`), with no cross-context lease against a service worker replay.
- Current retry scheduling/backoff can be lost on reload because `nextAttemptAt` is not persisted.

No PostgreSQL migration or new server endpoint is proposed. The work is a client/PWA build change plus a shared local sync core used by both the page and the service worker.

---

## 2. Reference Files The Agent Must Read

### 2.1 Authoritative documents

| File | Read for |
| --- | --- |
| `MASTER_PROMPT.md` | Offline queue requirement: IndexedDB outbox + Background Sync, dedupe on replay with same `client_uuid` |
| `agent.md` | Rule 6: `opensrc/offline-queue/simpletracker` is shape-only; implement with Workbox Background Sync + IndexedDB directly; mandatory vertical slicing and skills |
| `QR_CODES_MASTER_SPEC.md` | §6.2 exact copy, §6.3 PWA/cache scope, §6.4 outbox contract, §6.5 edge cases, §3 guardrails, §9 approval pattern |
| `product brief.md` | §6.1 public form states, §6.8 resilience/idempotency, offline copy and privacy |
| `design-master-spec.md` | §4 API/realtime contracts, §14 A1–A8 guardrails |

### 2.2 Current implementation (read-only before implementation)

| File | Current responsibility / gap |
| --- | --- |
| `apps/web/src/lib/offline/db.ts` | IDB `lce-public` v1; stores `formCache` and `outbox`; `OutboxEntry`; `getOutboxEntry`, `putOutboxEntry`, `deleteOutboxEntry`, `listOutboxEntries` |
| `apps/web/src/lib/offline/outbox.ts` | `buildSubmissionPayload`, `submitLeadOnce`, 15s timeout, outcome classification (`confirmed` / `retryable` / `needs_attention`), imports `@/lib/api` |
| `apps/web/src/lib/offline/sync.ts` | Page-only single-flight `syncOutbox`, in-memory listeners, backoff `2s…30s`, 5-min cap, `Retry-After` handling; no cross-context lease and no persisted next-attempt time |
| `apps/web/src/components/public/PublicForm.tsx` | Registers `/f/sw.js` scope `/f/`, primes caches via `CACHE_URLS`, triggers sync on online/visibility/load, handles submit outcomes/views (`form`, `queued`, `needs_attention`, `success`); currently submits before writing outbox |
| `apps/web/public/f/sw.js` | Hand-written GET-only cache SW (`lce-public-shell-v1`, `lce-public-assets-v1`, network-first page, cache-first assets, offline HTML); **no Background Sync** |
| `apps/web/src/lib/api.ts` | `ApiError` with status/code/details/retryAfterMs, `submitPublicLead`; contains page/admin helpers — shared SW modules must not pull `window`/`localStorage` access into the worker |
| `apps/api/src/routes/public-campaigns.ts` | Anonymous campaign GET + idempotent lead POST; rate limiter with `Retry-After`; paused valid token accepted; `ON CONFLICT (client_uuid) DO NOTHING`; emits after insert |
| `apps/web/package.json` | Next 16.5.3 web workspace; no Workbox or SW bundler installed |
| `apps/web/src/app/globals.css` | Existing offline/sync classes (`public-card-queued`, `public-sync-indicator`, `public-queue-count`, `public-outbox-banner`, `public-cache-note`, `public-alert`) |
| `apps/web/public/f/manifest.webmanifest` | Existing public PWA manifest |

---

## 3. Hard Guardrails

1. **Single source of truth.** `lce-public/outbox` is the only durable pending-submission queue. Do **not** call Workbox's `Queue.pushRequest` / `BackgroundSyncPlugin` default request queue to store a second copy of the submission body. Workbox supplies the background-sync lifecycle/tag; the custom `onSync` handler reads and updates the app outbox.
2. **Same `client_uuid` forever.** Generate once per submission, persist in the outbox, reuse on every page retry and every service-worker replay. Never generate a new UUID per attempt.
3. **No fake success / no silent loss.** `201` or `200` duplicate = confirmed and delete local PII. `400`/`404`/`410` on replay = `needs_attention`, retain data. Never delete a queued entry on retryable failure.
4. **Approval gate for dependencies/build.** `QR_CODES_MASTER_SPEC.md` A7 forbids new dependencies without approval. This feature requires approval for `workbox-background-sync` (plus its Workbox transitive packages) and a dev-only SW bundler (planned: `esbuild`) because the SW now imports shared code and Workbox modules. No CDN `importScripts` — bundle locally so the SW installs/works offline and has no external runtime dependency. If dependency approval is refused, stop and ask; do not hand-roll a hidden substitute outside this spec.
5. **No server/schema surprises.** No Postgres migration, no new public endpoint, no weakening idempotency/rate limits/QR attribution. If verification finds `Retry-After` missing or malformed on 429, the only allowed server change is returning the already-contracted header correctly; ask before touching API code.
6. **Scope isolation.** SW remains scoped to `/f/` and only handles public form GET navigations/allowed assets; never cache `/api/*`, `/dashboard`, `/login`, admin assets, or submission responses. Background sync must POST only to `/api/public/campaigns/:id/leads`.
7. **No PII leakage.** No PII in cache names, URLs, sync tags, Workbox logs, console logs, BroadcastChannel messages, or Workbox's internal queue database. Pending PII lives only in `lce-public/outbox` until confirmed; then it is deleted.
8. **Honest platform support.** Workbox Background Sync is an enhancement, never the only sync mechanism. Keep foreground load/online/visibility/backoff/Retry-now sync. Do not claim background delivery on browsers without the Background Sync API.
9. **Preserve product copy and existing cache behaviour.** Keep the exact queued and success messages from §6.2. Keep `/f/q/:token` and `/f/:campaignId` direct, anonymous, no-redirect routes. Keep existing offline cache strategy unless a change is required and tested.
10. **Workflow.** Load/apply `karpathy-guidelines` and `code-simplification`. Deliver vertical slices below, each with checks (`typecheck`, `lint`, `build` as applicable). Keep changes uncommitted; test scripts/screenshots outside the repo; do not touch credentials or existing migrations.

---

## 4. Current Repo Facts

Verified in the working tree:

- `OutboxEntry` fields today: `client_uuid`, `campaignId`, `qrToken`, `data`, `createdAt`, `state: "queued" | "needs_attention"`, `attempts`, `lastAttemptAt`, `lastError`.
- `db.ts` opens `lce-public` v1 with `formCache` (key `cacheKey`) and `outbox` (key `client_uuid`).
- `outbox.ts` `submitLeadOnce` classifies:
  - `confirmed`: `201` new or `200` duplicate lead.
  - `retryable`: network/status `0`, timeout, `408`, `429`, `5xx`; preserves `retryAfterMs`.
  - `needs_attention`: other `4xx`, with user-safe messages for validation, invalid QR token, inactive/missing form.
- `sync.ts` processes queued entries sequentially, updates attempts/lastError, deletes after confirmation, schedules one in-memory backoff timer, emits listener events. It does not persist next-attempt time or lock entries across tabs/SW.
- `PublicForm.tsx` creates/reuses `uuidRef`, calls `submitLeadOnce` directly, then writes a queued entry only on retryable outcome; handles initial validation inline and 404/410 screens; registers `/f/sw.js`; primes caches; triggers foreground sync.
- `sw.js` currently returns early for all non-GET requests; no `sync` listener or tag registration.
- API responds `201`/`200` with lead, `429` includes `Retry-After` (also exposed in CORS), and accepts valid paused QR tokens on submission for offline replay.
- Workbox is not installed. `opensrc/offline-queue/simpletracker` is already cloned as shape reference only; ignore its Supabase/MUI/Zustand code.

---

## 5. Target Architecture

### 5.1 Layering decision

Use **Workbox `Queue` with a custom `onSync` callback as the Background Sync scheduler**, not as the data store:

```
PublicForm submit
  -> write-ahead queued entry in lce-public/outbox
  -> direct POST attempt (page, shared transport)
      confirmed       -> delete entry, show success
      retryable       -> keep entry, show queued, ask SW to register sync tag
      needs_attention -> initial submit: show inline/unavailable + remove prewrite;
                         queued replay: keep needs_attention
  -> foreground triggers (load, online, visibility, timer, Retry now)
  -> SW message "REGISTER_OUTBOX_SYNC" -> workbox Queue.registerSync()

Browser connectivity restored / Workbox sync tag fires
  -> SW custom onSync(handleBackgroundSync)
  -> cross-context lease claim on lce-public/outbox entry
  -> same shared transport POST with same client_uuid
  -> confirmed: delete; retryable: persist attempts/nextAttemptAt + throw so browser retries;
     needs_attention: retain entry; BroadcastChannel notify open pages
```

Why custom `onSync`: Workbox's default queue stores serialized requests in its own IDB and retries requests without the outbox's `needs_attention` semantics. We never use that store; `workbox-background-sync` provides the browser Background Sync registration/lifecycle while all durable state remains in `lce-public`.

### 5.2 Outbox entry additions

Keep IDB version 1 and `OutboxEntry` store key `client_uuid`. Add optional fields (readers must default missing values on old records; no store/index migration needed):

```ts
{
  // existing fields unchanged
  nextAttemptAt: string | null;   // ISO; null/absent = due now; persisted Retry-After/backoff
  leaseId: string | null;         // per-attempt random id; null/absent = unlocked
  leaseUntil: string | null;      // ISO; stale claims expire so a killed worker/context never blocks forever
}
```

- `leaseUntil` TTL must exceed the 15s submit timeout with margin: use **30s**.
- Claim is atomic in one `readwrite` IDB transaction: read entry; if not `queued`, skip; if `leaseUntil > now`, skip; if `nextAttemptAt > now`, skip/defer; else set `leaseId`, `leaseUntil`, increment `attempts`, set `lastAttemptAt`, persist, return claimed entry.
- Release/finalise clears `leaseId`/`leaseUntil` on update; confirmed deletes the entry.
- `nextAttemptAt` handles `429 Retry-After` and exponential backoff across reload/SW restarts. Backoff still `2s * 2^(n-1)` capped at `30s`; respect `Retry-After` up to the existing 5-minute max for foreground retry scheduling; a 429 with longer server delay must not be retried early.
- Existing entries missing new fields are treated as `nextAttemptAt=null`, `leaseId=null`, `leaseUntil=null`.

### 5.3 State machine

| State / event | Local data | Server expectation | UI |
| --- | --- | --- | --- |
| Initial submit selected | Prewrite `queued`, `attempts=0`, `client_uuid` | none yet | Submitting spinner |
| Initial confirmed (`201`/`200`) | Delete outbox entry | One lead | Exact success copy |
| Initial retryable | Keep `queued`, increment attempts, set error/nextAttemptAt | none or unknown (lost response) | Exact queued copy + `Waiting to send`/`Retry now` |
| Initial permanent `400` validation / `404` / `410` | Remove untouched prewrite only; preserve existing field-error/paused/missing handling | rejected | Inline errors or paused/unavailable screen |
| Queued replay confirmed | Delete outbox entry; broadcast change | `201` once or `200` duplicate | If page open: success; no fake success while pending |
| Replay retryable (`0`/timeout/`408`/`429`/`5xx`) | Keep `queued`, update attempts/error/nextAttemptAt, release lease | none / maybe inserted (lost response) | Still `Waiting to send`; schedule retry |
| Replay `400` validation/token, `404`, `410` | Keep entry, state `needs_attention`, release lease | rejected | Actionable needs-attention/review state; never sent |
| Another context already claimed entry | No write | none | No duplicate request from same context |

### 5.4 Contexts, locking, and reconciliation

- Page and SW share the same origin IDB and origin storage.
- **Cross-context single-flight:** both page sync and SW sync must use the atomic IDB lease (§5.2). A stale lease >30s may be reclaimed only by an atomic read-write transaction that verifies it expired; confirm the old owner is not still in flight via the lease TTL + server idempotency safety net.
- Keep existing same-context `inFlight` promise in page `sync.ts`.
- Use a `BroadcastChannel("lce-outbox-sync")` (guarded by `typeof BroadcastChannel`) for change notifications:
  - Payload only: `{ type: "outbox-changed", clientUuid, state: "confirmed" | "queued" | "needs_attention" }`. No PII.
  - SW posts after each outcome; page listens, re-reads outbox via `listOutboxEntries`, updates banner/count/focused view. Ignore self-originated changes or refresh idempotently.
  - Page may also broadcast after its own sync so other open tabs reconcile.
  - Fallback when unavailable: existing visibility/online/load sync + reload reconciliation.
- Open page UI should never display success for an entry unless the entry is deleted by a confirmed outcome for that `client_uuid`; when SW confirms the focused entry while page is open, transition to success (clear values/uuid) or at minimum remove queued state and announce success; on next load, confirmed entries are already gone from outbox.

### 5.5 Shared sync core (page + SW safe)

Split logic into modules with no React, no `window`, no `document`, no `localStorage`, and no admin auth imports:

- `apps/web/src/lib/offline/transport.ts` (new or extracted): SW-safe `submitLeadCore(source, signal)` equivalent to `submitLeadOnce` outcome classification; same 15s timeout, `fetch` with same-origin absolute URL, `ApiError` parsing, retryable statuses, safe messages. `outbox.ts` re-exports/uses it so existing imports stay stable.
- `apps/web/src/lib/offline/db.ts`: keep page exports; add shared lease-aware operations (`openPublicDb` may be exported internally, `claimOutboxEntry`, `releaseOutboxEntry`, `update...`, etc.) implemented with atomic transactions. All code must run in a service worker (uses only `indexedDB`, `crypto`, timers).
- `apps/web/src/lib/offline/sync-core.ts` (new): pure-ish orchestration `runOutboxSyncCore({ context: "page" | "service-worker", emit?, now? })` doing list → claim due entries → transport → confirmed/retryable/needs_attention updates → remaining queued status. Accept an event callback so page `sync.ts` maps events to existing `OutboxSyncEvent` listeners and SW uses it to broadcast/notify clients.
- Page `sync.ts` keeps exported API (`subscribeOutboxSync`, `scheduleOutboxRetry`, `syncOutbox`, `triggerOutboxSyncNow`, `resetOutboxSyncForTests`) and passes callbacks into core; adds persisted next-attempt scheduling and BroadcastChannel listener. Page backoff timer computes delay from earliest `nextAttemptAt`/backoff.
- Build script must resolve `@/` imports or shared modules must use relative imports; verify no top-level browser-only access in the bundled graph. `PublicForm` existing API can keep working.

### 5.6 Write-ahead submit flow in `PublicForm`

Replace "network first, queue after failure" with:

1. Validate client-side as today; create/reuse `client_uuid` once.
2. Persist/update outbox entry `state:"queued"`, `attempts:0` (or existing attempts), `createdAt` preserved, no `nextAttemptAt`/lease. If IDB write fails, show existing local-storage error and do not claim saved.
3. Attempt `submitLeadOnce` directly (foreground). On confirmed: delete entry, clear form/uuid, show exact success.
4. On retryable: update entry error/attempts/nextAttemptAt (preserve write-ahead entry), show exact queued copy, schedule foreground retry, ask SW to register Background Sync tag.
5. On initial permanent outcome (`400` validation, invalid token, `404`, `410`): keep existing inline/screen handling and remove only the untouched prewrite for this initial submit (per QR spec initial online validation is not queued). If the submit was already queued/replayed from outbox, keep `needs_attention` instead.
6. Never overwrite other `client_uuid` entries; shared-device multiple students remain separate sorted entries.

### 5.7 API contract (unchanged unless verification finds a defect)

`POST /api/public/campaigns/:campaignId/leads` with `{ client_uuid, data, qr_token? }`:

- `201` new / `200` duplicate `client_uuid`: confirmed, same lead/source, no duplicate `lead:created`; client removes outbox entry.
- `400` validation / invalid QR token: not retryable; queued replay → `needs_attention` retained.
- `404` campaign/QR missing, `410` inactive QR: not retryable; queued replay → `needs_attention` retained (paused-but-valid token on submit remains accepted per existing server contract).
- `408`, `429` (honour `Retry-After`), `5xx`, network error, timeout: retryable, queued.
- Background sync must send the same payload fields and headers as page submission (no auth, same-origin, JSON content type), not invent a different endpoint or batch format.

---

## 6. Service Worker and Workbox Background Sync

### 6.1 Dependencies and build pipeline (approval required)

Planned additions, exact versions pinned and lockfile updated only after approval:

- `apps/web` dependency: `workbox-background-sync` (pulls `workbox-core` transitively).
- `apps/web` devDependency: `esbuild` (or equivalent approved local bundler) to bundle the SW from TypeScript/shared modules into the static artifact.
- Do not add Workbox CDN/importScripts. Do not add Workbox routing/strategies unless separately approved; existing hand-written cache logic stays.

Build design:

- New source `apps/web/src/sw/public-sw.ts` (or `apps/web/src/lib/offline/sw.ts`) owns: existing cache logic from `public/f/sw.js`, Workbox Queue setup, `sync` handler, message handler, BroadcastChannel notify.
- New `apps/web/scripts/build-sw.mjs`: bundle with `esbuild` (`bundle: true`, `format: "iife"`, `platform: "browser"`, `target: "es2022"`), define production env as needed, resolve `@/` alias or relative imports, output `apps/web/public/f/sw.js`. Ensure deterministic output and no unresolved imports/warnings. Fail build on bundle errors.
- `apps/web/package.json`: add `"build:sw": "node scripts/build-sw.mjs"` and run it before `dev`, `build`, and `start`/verification (`predev`, `prebuild`; root build already runs workspace build). Decide generated `public/f/sw.js` is tracked (current file is tracked); never hand-edit it after the build step is introduced. Document in README/PLAN later only if docs update is approved.
- Generated SW must remain valid for the existing registration call `navigator.serviceWorker.register("/f/sw.js", { scope: "/f/" })` without `{ type: "module" }`.
- Check Next dev/build/typecheck/lint still pass; SW source may need WebWorker typing approach that does not conflict with Next DOM lib; ESLint clean.

### 6.2 Workbox Queue initialization and tag registration

In the SW bundle:

```ts
import { Queue } from "workbox-background-sync";

const OUTBOX_QUEUE_NAME = "lce-lead-outbox";
const OUTBOX_SYNC_TAG = `workbox-background-sync:${OUTBOX_QUEUE_NAME}`;

const outboxQueue = new Queue(OUTBOX_QUEUE_NAME, {
  onSync: async () => {
    await handleBackgroundSync(); // custom callback, see 6.3
  },
});
```

- Never call `outboxQueue.pushRequest` / `unshiftRequest` or use `BackgroundSyncPlugin`. The Workbox queue's internal store must remain empty; all state is in `lce-public/outbox`.
- Register the sync tag only from the SW in response to the page message:
  `{ type: "REGISTER_OUTBOX_SYNC" }` → `try { await outboxQueue.registerSync(); } catch { /* unsupported/enhancement */ }`.
- Keep Workbox logging off in production (do not enable `workbox.setConfig({ debug: true })`; no payload logging).
- Ensure the Workbox `Queue` sync listener is actually bound to `OUTBOX_SYNC_TAG` and invokes the custom `onSync` (verify via CDP-dispatched sync event in §10.2). If the installed Workbox version requires explicit event wiring for custom `onSync`, wire a single `self.addEventListener("sync", ...)` for that tag without double-running the callback; acceptance test for exactly one POST per entry is required either way.

### 6.3 Background sync handler algorithm

`handleBackgroundSync()` (in SW/shared core) runs inside the sync event lifetime and must:

1. Guard if `navigator.onLine === false` (hint only): throw a retryable error so the browser reschedules; actual fetch result decides otherwise.
2. Read outbox entries sorted by `createdAt`; consider only `state === "queued"` with `nextAttemptAt` null or due. Atomically claim each entry with lease before POST (skip if claimed/not due). If nothing due and queued entries exist only because of future `nextAttemptAt`, throw so browser retries later (or return/retry via Workbox after current sync; must not spin hot).
3. Attempt entries sequentially using the same shared transport/classification and same `client_uuid`; never parallelise one entry.
4. On confirmed: delete entry; post `{ type: "outbox-changed", clientUuid, state: "confirmed" }` on `BroadcastChannel`; continue.
5. On retryable: update entry (`state:"queued"`, attempts/lastError, `nextAttemptAt` from Retry-After or backoff), release lease, broadcast `queued`, stop processing further queued entries for this run (preserve order), and **throw** from the sync callback so the Background Sync event fails/rejects and the browser schedules a retry. Do not throw after all entries are confirmed or only `needs_attention` remain.
6. On needs_attention: update entry `state:"needs_attention"`, `lastError`, release lease, broadcast `needs_attention`; continue to subsequent entries.
7. Always release lease in `finally` if still held on retryable/failure; confirmed deletes. A killed SW leaves lease expiry to recover.
8. If `BroadcastChannel`/client posting fails, swallow — persistence is already committed. Never log `entry.data`.
9. If `lce-public` IDB is unavailable/blocked, fail safely (throw retryable so browser may retry; foreground remains).

### 6.4 Existing GET cache behaviour preserved

- Keep current cache names and logic (`lce-public-shell-v1`, `lce-public-assets-v1`, network-first `/f/*` navigations, cache-first `/_next/static/`, allowed `/media/`, manifest/icon, offline HTML fallback, `CACHE_URLS` message, activate cleanup/client claim, install skipWaiting).
- Keep exclusions exactly: no `/api/*`, `/dashboard*`, `/login*`, and never `/f/sw.js`; only GET requests handled by fetch listener. POST submissions are not intercepted by the fetch cache handler (Background Sync replays from outbox via fetch in SW).
- Do not rename cache versions unless cache logic/content requires invalidation; unnecessary rename deletes cached offline forms on update. If changed, test existing offline reload after update and note first-online-load limitation.
- Keep `/f/sw.js` served with appropriate no-cache/revalidation behaviour as currently configured; verify production `next start` serves the new bundle.

### 6.5 Page integration for sync registration and events

In `PublicForm.tsx` / page sync layer:

- After saving a queued entry (and on retryable outcome) request background sync registration:
  ```ts
  navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage({ type: "REGISTER_OUTBOX_SYNC" }))
    .catch(() => {});
  ```
  Do not await it before showing queued UI; failure is silent and foreground path still works. Avoid registering on confirmed/needs_attention-only.
- Keep existing load/online/visibility/backoff/`Retry now` foreground sync; `Retry now` may call `triggerOutboxSyncNow` and re-request tag when queued remains.
- Subscribe page sync to `BroadcastChannel("lce-outbox-sync")`; on message, refresh outbox count/entries and reconcile focused view:
  - focused queued entry deleted → clear form/uuid, show exact success state (or at least remove queued card and announce sent; choose consistent with existing `view === "success"` flow and test it).
  - focused entry now `needs_attention` → show existing review/details recovery UI.
  - other entries changed → update pending count/banner; do not disturb form values for a different student's entry.
- On page load, existing `syncOutbox`/route entry loading reconciles entries confirmed while page was closed; no stale queued banner for deleted entries.
- `CACHE_URLS` priming stays; no request payload enters cache messages.

### 6.6 Browser support and fallback matrix

| Browser capability | Behaviour |
| --- | --- |
| Service Worker + Background Sync API (Chromium/Android Chrome/Edge) | Tag registers; when connectivity returns and page may be closed, SW replays outbox; foreground still works while open; lease prevents duplicates |
| Service Worker, no Background Sync API (e.g. Firefox / unsupported versions) | Registration call no-ops/catches; foreground load/online/visibility/timer/Retry-now sync remains the only replay path; queued data persists in IDB across reloads |
| No service worker at all | Existing foreground outbox flow still works; honest queued UI; no claim of background delivery |
| First-ever offline visit (no cached shell/form) | Existing honest "Connect to the internet once to load this form" screen; background sync cannot create a form that never loaded |
| Browser closed / OS kills browser | Background Sync delivery is browser-scheduled and not guaranteed; data remains in IDB for next page open. Copy must not promise guaranteed immediate background delivery. |

---

## 7. UI / UX Requirements

- Keep exact copy:
  - Queued: `Saved on this device. We'll send it as soon as you're back online.`
  - Success: `Thank you — the admissions team has your details.`
- Sync indicator remains honest: `Waiting to send` → `Sending…` → success/`Sent`; never show success until confirmation (including SW-confirmed transition); show pending count and real retry status; no fake queue or timers.
- Background sync is invisible-to-slightly-helpful: no new permission prompt, install gate, or technical Workbox jargon. If background replay confirms while page open, UI transitions cleanly and clears PII from form state/outbox.
- Needs-attention remains recoverable: review/reopen flow preserves data; invalid token/schema message clear; paused/missing handling unchanged.
- Existing mobile layout, classes, accessibility, focus management, and reduced-motion behavior stay intact; test 390×844 and 1440×1000 no overflow/regression.
- Privacy note remains; after confirmation no PII remains in IDB outbox. Do not add analytics for student data.

---

## 8. Vertical Implementation Slices

Each slice must work end-to-end for its path, pass relevant checks, and be reviewable before the next. Load `karpathy-guidelines` + `code-simplification` first.

### Slice 1 — Shared core, write-ahead persistence, cross-context lease (no new deps)

- Add transport extraction/shared sync core, outbox optional fields and atomic claim/release, persisted `nextAttemptAt`.
- Update page `sync.ts` and `PublicForm` to write-ahead persist before network, use shared core, handle initial vs queued permanent errors, and reconcile lease behavior.
- Keep current foreground triggers; no SW/Workbox change yet.
- Verify: existing offline scenarios still work; reload/close after prewrite can replay via page sync; 429 persists delay; duplicate UUID server-safe; typecheck/lint/build; browser reload/queued/success/needs_attention checks.

### Slice 2 — Workbox Background Sync in scoped SW (approval required)

- Install approved deps; add esbuild SW build script; move existing cache logic into TS SW source; add Workbox Queue custom `onSync`, `REGISTER_OUTBOX_SYNC` message handler, BroadcastChannel notify, lease-safe background replay.
- Page sends registration message when queued; existing foreground path untouched as fallback.
- Verify production build: SW active; existing cached offline reload works; CDP-dispatched sync event with page closed replays queued entry exactly once; retryable failure throws/reschedules; Workbox internal request store empty; no admin/api cache; typecheck/lint/build.
- If Workbox package or build approval is denied, stop after Slice 1 and report; do not add alternative unapproved dependency.

### Slice 3 — UI reconciliation, fallback hardening, docs/tests

- BroadcastChannel reconciliation on open page (confirmed focused entry → success/clear; needs_attention → review; counts update); multiple entries/shared device; background sync unsupported browser fallback; service worker update/offline cache regression; PII/privacy audit.
- Update README/PLAN offline section only if approved as part of task (stale docs known); add/describe verification commands/scripts outside repo per spec.
- Full acceptance suite §10.

---

## 9. Approvals Required Before Slice 2

Explicit approval needed for:

1. Adding `workbox-background-sync` to `apps/web` and `esbuild` (or approved equivalent) devDependency to `apps/web` (overrides QR spec A7 no-new-deps rule for this feature), lockfile update.
2. Adding SW source build script and running it in web `predev`/`prebuild`, with generated `apps/web/public/f/sw.js` tracked/overwritten by bundler (source becomes authoritative; no further hand edits to generated file).
3. Adding shared offline modules/optional IDB entry fields (client-side schema only; no Postgres schema/migration) and any required page sync/UI integration.
4. If verification exposes an API defect, fixing only the existing contract (e.g. ensuring 429 `Retry-After` correctness); no new endpoint/contract change is planned.
5. Verification scripts/screenshots in `/tmp/opencode`; uncommitted changes; no credential edits.

---

## 10. Verification and Acceptance

### 10.1 Static / build checks

- `npm run typecheck`, `npm run lint`, `npm run build` (root or workspace equivalents) pass.
- `npm run build -w @lead-capture/web` runs SW bundle script; generated `public/f/sw.js` contains Workbox code, no unresolved imports, no CDN URLs, no console payload logging.
- Existing API tests pass (`npm test -w @lead-capture/api`); no new migration expected.
- Grep/static audit: no `pushRequest`/`BackgroundSyncPlugin` storing PII; no admin/auth paths in SW cache rules; single `client_uuid` format reused; generated artifact not hand-edited; `git status` only intended files, no commits/credentials.

### 10.2 Browser / Playwright verification (production-like build)

Use Playwright outside repo (`/tmp/opencode/verify-offline-sync.mjs`), Chrome `/usr/bin/google-chrome`, headless flags as in QR spec; scripts/screenshots under `/tmp/opencode`; production build + real API/DB (never mutate seeded destructive data; temp campaign if needed). Test mobile 390×844 and desktop 1440×1000 where UI changes apply.

1. **Foreground regression**
   - Online submit: prewrite happens, POST once, outbox empty, exact success copy, one lead row, no duplicate event.
   - Offline (after form loaded/cached): fill/submit → exact queued copy, no success, outbox entry with `client_uuid`, `state:queued`, attempts/error; reconnect → foreground sync sends once, deletes entry, QR count increments once; reload shows no stale pending card.
   - Paused QR cached then offline submit replay with valid paused token → accepted/attributed once (per existing contract); invalid/mismatched token queued replay → `needs_attention` retained with message, no attribution.
   - Stale schema/validation 400 on queued replay → retained `needs_attention`, review flow works, data not lost; initial validation 400 still inline not queued.

2. **Background sync with page closed**
   - Load production `/f/q/<token>` online; wait SW active/ready and cache primed. Simulate network/API failure (e.g. stop API while web server stays up, or block submission path) and submit → queued entry in IDB, page shows queued.
   - Close the page while API/network is unavailable. Restore API. Trigger deterministic Background Sync via CDP `ServiceWorker.dispatchSyncEvent` (tag `workbox-background-sync:lce-lead-outbox`) or wait for browser delivery; verify **no page open**: server gains exactly one lead with `qr_token` attribution, outbox entry deleted, Workbox internal queue IDB has zero requests, no PII in caches/console.
   - Reopen `/f/q/<token>`: no stale queued entry; form usable; no duplicate lead on later sync/reload.
   - Double trigger sync events + simultaneous page `online`/`Retry now`: lease ensures no concurrent same-entry POST or at worst server idempotency yields one row; verify one lead/one count/one event. Verify stale lease recovery after simulated worker kill/expiry.

3. **Retryable/needs-attention/error matrix**
   - Network failure, timeout, 500, 429 (`Retry-After` short e.g. set header/mocked response) → SW throws/reschedules and persists `nextAttemptAt`; not retried before due; eventually confirmed; no duplicate rows.
   - 400 validation / invalid token / 404 / 410 during SW replay → `needs_attention` retained; sync handler resolves (does not infinite-spin); reopen shows review/recovery; user can retry/clear appropriately without silent loss.
   - Multiple students/entries queued on one device → processed sequentially sorted createdAt, each own UUID, all sync, no overwrite; one failing doesn't delete others.

4. **Fallback / scope / PWA regression**
   - Disable/emulate no Background Sync (e.g. Firefox or Chromium feature off/CDP check) → queued entry persists, foreground load/online/visibility/`Retry now` still replays; no JS errors.
   - Offline reload still serves cached public form (not browser offline page); first-ever offline fresh context still shows honest “Connect to the internet once…” screen with Retry; admin `/dashboard`/`/login` and `/api/*` not cached/served by public SW.
   - Service worker registration/update works on `next start`; `CACHE_URLS` priming still caches form/assets; check no console errors (except known harmless favicon).
   - Privacy: inspect Cache Storage, IndexedDB (`lce-public`, `workbox-background-sync`), console/network; confirm no PII in caches/logs/Workbox queue and outbox cleared after confirmed.

### 10.3 Definition of done checklist

- [ ] Approval gates in §9 explicitly approved before dependency/build/Slice 2 work.
- [ ] Existing `lce-public` outbox remains single durable source of truth; no duplicate Workbox request queue stores PII.
- [ ] Write-ahead submit persists queued entry before network; same `client_uuid` reused on page and SW replays; confirmed clears entry/PII; retryable keeps entry; queued permanent errors become `needs_attention`; initial validation/404/410 behavior preserved.
- [ ] Persisted `nextAttemptAt` + 429 `Retry-After` respected across page reload/SW restart; backoff unchanged; cross-context lease/claim prevents concurrent same-entry replay and recovers stale leases.
- [ ] Scoped SW built from Workbox + shared TS source via approved build script; Workbox `Queue` custom `onSync` replays app outbox; registration message/tag works; unsupported browsers fall back silently.
- [ ] Background sync works with form page closed (verified via production-like build/CDP sync event): exactly one lead, correct QR attribution, one `lead:created`, outbox cleared, Workbox queue empty.
- [ ] BroadcastChannel/page reconciliation updates queued/success/needs_attention/count honestly; no success before confirmation; multiple entries/shared device work.
- [ ] Existing offline cache shell/form/assets and scope exclusions unchanged; offline reload/first-ever-offline/admin-isolation tests pass.
- [ ] No PII in SW caches/logs/Workbox store/BroadcastChannel; exact queued/success copy unchanged; mobile/desktop/a11y no regressions.
- [ ] Root/web typecheck/lint/build and API tests pass; tests/scripts outside repo; only intended files changed; uncommitted.

---

## 11. Known Pitfalls / Notes

- **Do not use the default Workbox request queue as a second outbox.** It stores request bodies in `workbox-background-sync` IDB and does not surface the app's `needs_attention`/review semantics. Custom `onSync` over `lce-public/outbox` is the required design.
- **Workbox Queue `onSync` must actually bind and errors must reject the sync event.** Verify the installed version's `Queue` constructor registers a sync listener for its tag without a prior `pushRequest`; test with CDP `ServiceWorker.dispatchSyncEvent`. If not, bind one explicit sync listener for the exact tag without double execution, and never register a second handler with a different tag.
- **Workbox Background Sync only catches network exceptions for its plugin queue; we bypass the plugin entirely.** Our handler must classify HTTP 429/5xx/400 etc. itself using the shared transport, not assume Workbox retries them.
- **Throwing is the retry signal.** A SyncEvent whose promise resolves after a retryable failure will not be automatically retried by the browser. Throw/reject only when queued retryable entries remain; resolve when empty or only `needs_attention` to avoid endless retry loops.
- **`Retry-After` is seconds or HTTP date?** Existing `api.ts` parses it into `retryAfterMs`; use that parsed value, do not re-implement loosely in SW. Persist `nextAttemptAt` as ISO and skip before due.
- **Lease races.** Claim atomically in one IDB transaction; do not read then write in separate transactions. Never let stale lease permanently block a student; TTL > 15s timeout + margin, expiry reclaim. Server idempotency still protects lost-response duplicates.
- **Closed-page background sync testing is not DevTools offline checkbox.** DevTools offline can affect only page requests; verify with API server stopped/network-level failure and CDP sync dispatch or real offline emulation. Never simulate success by manually inserting leads without checking client outbox cleanup.
- **Page close mid-request loses current implementation's payload.** Write-ahead persistence is essential before adding background sync; without it, closing during a failed/delayed fetch leaves nothing for the SW to replay.
- **Background Sync is not guaranteed on iOS/low-power/killed browser.** Keep foreground retries and persistent IDB; copy stays honest and never promises instant delivery.
- **Admin scope.** Do not cache `/api/*`, `/dashboard`, `/login`; do not let SW fetch handler intercept POST or store responses. Broadcast messages carry no PII.
- **Build artifact churn.** Generated `public/f/sw.js` must be rebuilt by `prebuild`/`predev` and committed as the served artifact if tracked; verify `next start` serves updated file and no stale hand-written copy diverges from `src/sw`.
- **Don't break existing exact copy, QR attribution, paused-token replay, or idempotent 200 duplicate semantics while refactoring.** Keep `client_uuid` and payload shape identical to current API tests.
- **No unapproved extras:** no new backend queue, Redis, web push, native app, schema changes, or analytics. No commit/credential changes.

---

## 12. Handoff Summary

Implement durable offline submission replay for the public form using the existing `lce-public/outbox` IndexedDB queue and the existing idempotent public API. Add write-ahead persistence and shared SW-safe sync core with cross-context lease/persisted retry timing, then bundle the scoped service worker with Workbox Background Sync (custom `onSync` over the app outbox, never Workbox's request store) and register its sync tag via a page message. Keep current foreground sync/cache/copy/QR attribution behaviour and fallbacks; verify with production-like browser tests including page-closed CDP sync replay, retryable/needs-attention matrix, duplicate-safe settlement, and privacy/scope audits. Requires explicit approval for Workbox + SW bundler dependency and build-pipeline changes before Slice 2; no code, schema, dependency, or credential changes have been made by this spec, and no commits.
