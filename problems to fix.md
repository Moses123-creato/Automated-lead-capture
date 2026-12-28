# Problems to Fix — Lead Capture Engine

Verified against the actual code on **2026-12-26**, in the context of a live event with **500+ students entering leads** (many sharing venue Wi-Fi / mobile-data NAT, a mix of iPhones and Androids, patchy coverage).

No invented problems: everything below cites a real file and line. Items checked and found healthy are listed at the end so you can see what was ruled out.

---

## Verdicts on your three concerns

| # | Concern | Does this system have it? | Red code? | Bypass? |
|---|---------|---------------------------|-----------|----------|
| A | Shared venue IP + strict per-IP limit blocks real students | **No** — limit is already set high (2000 / 15 min) and load-tested from a single IP | Not red. One production config gap found (see A.2) | Yes for the event; fix A.2 before production |
| B | Offline doesn't help a student who never loaded the form | **Yes**, but it's inherent to every PWA and already handled honestly | Not red | Yes — exactly your pre-cached-tablet advice; the app itself tells the student this |
| C | iPhones have no Background Sync → queued leads stuck | **No** — the system never uses Background Sync anywhere; drain is page-driven on open/online/visible | Not red | Already implemented on all platforms incl. iOS |

---

## A. Rate limiting vs. shared venue IP

### A.1 The core concern — already solved, not a problem

**Evidence**

- `apps/api/src/routes/public-campaigns.ts` line 25: `leadRateLimiter` = `rateLimit({ windowMs: env.LEAD_RATE_LIMIT_WINDOW_MS, limit: env.LEAD_RATE_LIMIT_MAX })`, with the comment *"Defaults are sized for a whole cohort (1,000 students) sharing one network IP."* The 429 handler sets `Retry-After` and returns a JSON `RATE_LIMITED` error.
- `apps/api/src/config/env.ts`: `LEAD_RATE_LIMIT_MAX` default **2000**, window default **900 000 ms (15 min)**. `.env` and `.env.example` both carry 2000 / 900000.
- `apps/api/tests/load.test.ts`: **1000 submissions, 500 concurrent, all from one IP** (127.0.0.1 via plain `fetch`), asserting every response is 201, zero 429s, zero 5xx, zero duplicate rows. This is literally your "load-test from a single IP" advice, and it's green.
- Front end treats 429 as retryable with backoff from `Retry-After` (`apps/web/src/lib/offline/outbox.ts` line 80), so even a collision self-heals.
- Server-side dedupe makes retries idempotent: `leads.client_uuid` is UNIQUE (`db/migrations/1766561000000_initial-schema.sql`) and the insert uses `ON CONFLICT (client_uuid) DO NOTHING`, returning the existing lead with 200.

**Judgement.** 500 students × one submission (plus offline retries) fits comfortably inside 2000 per 15 minutes even if the entire venue shares one IP. Not red code; nothing to change for the event.

### A.2 Real gap found: `trust proxy` is never configured

**What.** `apps/api/src/app.ts` never calls `app.set("trust proxy", ...)`. Your deployment plan (Path A in `Cloudflare deployment for lead capture engine.md`) puts the API behind the Cloudflare proxy, so `req.ip` becomes a Cloudflare edge/tunnel IP — the limiter keys on proxy IPs, not real student IPs, which collapses the "per-student" semantics into a roughly shared bucket.

**Does it break 500?** No. Verified against express-rate-limit 8.7.6 (`dist/index.cjs` lines 389–411): the `trustProxy` / `xForwardedForHeader` validations only **log a warning, never throw** — so no crash, no blocked leads. At 500 students you stay far under 2000/15 min even with the whole venue in one effective bucket. Your own deployment doc already flags this correctly: read the client IP from `CF-Connecting-IP`, and prefer WAF rate limiting on `POST /public/...` (lines 18, 75, 99, 105).

**Fix (before production, not before the event).** Either set `trust proxy` with a proper hop count for the tunnel and add a `keyGenerator` that prefers `CF-Connecting-IP`, or — cleaner behind Cloudflare — enforce the limit in the WAF for the two public POST routes and keep the in-app limiter as a backstop. Also: the in-memory limiter store is only correct while the API runs **single-instance** (current design). If you ever scale API replicas, the effective limit multiplies per replica — move to WAF or a Durable Object store first.

**Priority: Medium — config fix before production; safe to bypass for a 500-student event.** (The admin login limiter, 20/15 min in `apps/api/src/routes/auth.ts`, is also IP-keyed, but students never touch `/api/auth/login`, so it's irrelevant to the event.)

---

## B. Offline first-load limit (student with zero network can't open the form)

**Evidence this is real, inherent, and already handled honestly**

- A service worker cannot exist on a device before the first online visit — true of every PWA, no code can fix it.
- `apps/web/public/f/sw.js` is scoped to `/f/`, caches the form page shell (network-first, cache `lce-public-shell-v1`), `/_next/static/`, `/media/` (except `.mp4`), the manifest and icon; its offline fallback page says: *"Connect to the internet once to load this form. Once this form has loaded once on this device, it can keep working if the connection drops."* — with a Retry button.
- The form definition is *also* cached in IndexedDB (`apps/web/src/lib/offline/db.ts`, `CachedFormDefinition` in the `formCache` store). In `PublicForm.tsx`, `load()` uses the cached definition when `navigator.onLine === false`, on fetch failure, or after a 12 s timeout; if there's no cache at all it renders an honest `offline-unavailable` state (~line 1068): WifiOff icon + "Connect to the internet once to load this form" + Retry. No misleading spinner, no silent failure.
- QR codes point at `${PUBLIC_URL}/f/q/:token` (`QR_CODES_MASTER_SPEC.md`) — the same SW-scoped route, so a scanned QR lands inside the cached experience.
- After a successful load, `primeCache` asks the SW to store the current page plus its resources.

**Judgement.** Real, but not a red code — it's a physical constraint with an honest in-product message. Your bypass is the right one and needs no code: **before doors open, load the form once (online) on a staff tablet/laptop in each dead zone**, and keep it open for students to use. Optionally print the form's short URL as a fallback alongside the QR.

---

## C. iPhones / no Background Sync

**Evidence the system never depends on Background Sync**

- No `sync` event listener anywhere in `apps/web/public/f/sw.js`; no Workbox in `apps/web/package.json`. Nothing on iOS can silently fail, because nothing was ever delegated to the browser's sync queue.
- Queue drain is page-driven: `apps/web/src/lib/offline/sync.ts` serially syncs the IndexedDB outbox with backoff (2 s → 30 s cap; retry schedule cap 5 min; single-flight guard).
- `triggerOutboxSyncNow()` fires in `PublicForm.tsx` on: form ready/mount (line 642), the window **`online` event** (line 640), **`visibilitychange` → visible** (line 641), after a submit attempt, and the manual "Retry now" button (line 729).
- Entries persist in IndexedDB, so if iOS kills the tab mid-queue nothing is lost — the next open drains it.

**Judgement.** This is exactly your "retry when the app opens and when the connection returns," already implemented, and it behaves identically on iOS Safari and every other browser. **Not a red code; nothing to add for the event.**

**One honest spec-vs-build delta (optional enhancement, not a defect).** `OFFLINE_SYNC_MASTER_SPEC.md` planned a Workbox Background Sync drain inside the SW (so Android/Chrome could flush the queue while the browser is closed). That part was never built. Consequence: queued leads only send **while / the next time the form page is open** — e.g. a student who queues offline and never reopens the page never flushes. There is no lead loss (the entry persists and drains on next open), and on iOS it makes no difference since Safari has no Background Sync anyway. If you want it: add a `sync` listener + Workbox queue in `sw.js` as a best-effort extra drain for Android, keeping the existing page-driven path as the reliable one. **Priority: Low / optional.** Operationally, tell students who queued offline to reopen the form once they're back in coverage.

---

## Other real problems / workflow disconnections found

### 1. Production env values that can silently zero **all 500 leads** — highest consequence, easiest to miss

**What.** Three values must be right at specific moments; none of them fail loudly — they fail by sending student traffic to the wrong place or rejecting it.

| Value | Where | When it must be set | If it's wrong |
|---|---|---|---|
| `NEXT_PUBLIC_API_URL` | `apps/web/src/lib/api.ts` (defaults to `http://localhost:4000`); `NEXT_PUBLIC_*` is **inlined at web build time**, not runtime | Before you run the **production web build** | Every form load and every submit targets localhost → **total lead-capture failure for all 500 students** with no server-side error to notice |
| `PUBLIC_URL` | QR generation (`${PUBLIC_URL}/f/q/:token`) | **Before QR codes are generated/printed** — QRs permanently encode it | Printed QRs point at the wrong/staging domain; reprinting after the fact is the only fix |
| `WEB_ORIGIN` | CORS in `apps/api/src/app.ts` | Before first student scans | Browser blocks all API calls from the public form |

Your `Cloudflare deployment for lead capture engine.md` already lists all three as required production values (line 77). Repeating them here because a missed one is indistinguishable from "the system is down."

**Fix:** a pre-event checklist item — build the web app with production `NEXT_PUBLIC_API_URL`, set `PUBLIC_URL`/`WEB_ORIGIN`, then generate QR codes last, then scan one printed QR with a phone on venue network and submit one test lead end-to-end.
**Priority: Critical — deployment step, not a code defect. Bypassable only by doing it.**

### 2. Stale cached form if fields are edited mid-event

**What.** Offline devices keep the cached form definition. If an admin edits campaign fields (especially adding a *required* field) after students have cached the form, those students' submissions fail server validation → they land in `needs_attention` with the editable recovery UI. A newly *required* field can't be filled offline, so that lead can't be recovered until the student is online and the form refreshes.

**Does it break 500?** Only if the schema changes mid-event. The failure is visible (needs_attention, not silent loss).

**Fix:** operational, not code — **freeze the field schema before doors open**; treat mid-event edits as a last resort and expect some needs_attention entries afterwards.
**Priority: Low — operational discipline.**

### 3. PWA manifest `start_url`/`scope` mismatch

**What.** `apps/web/public/f/manifest.webmanifest` has `start_url: "/"` and `scope: "/"`, while everything else is `/f/`-scoped. The app's `/` route is a client-side redirect to `/dashboard` or `/login`. So a student who uses "Add to Home Screen" and launches from the icon lands on a login redirect, not the form.

**Does it break 500?** No — the QR-scan flow (the primary flow) never touches the manifest. This only affects home-screen installs.

**Fix:** set `start_url` to the campaign form route (when there's exactly one active campaign, e.g. `/f/<campaignId>`), and align `scope` to `/f/`. Note `scope` in the manifest and the SW's registration scope are independent, so changing the manifest won't disturb the service worker.
**Priority: Low — cosmetic/UX inconsistency, optional.**

---

## Checked and healthy — no action needed

Verified so nothing here is re-flagged as a problem:

- **DB under load:** PG pool max 20; the 1000-submission / 500-concurrent single-IP load test is green with zero errors and zero duplicates.
- **Idempotent retries:** unique `client_uuid` + `ON CONFLICT DO NOTHING`; duplicate resubmit returns 200 with the existing lead; a failed outbox-entry delete self-heals via resubmit → 200 → confirmed → delete retried.
- **429 behavior:** front end honors `Retry-After` with backoff; the 900 s→300 s cap on the stored value (`MAX_RETRY_DELAY_MS`) is harmless at these sizes.
- **Admin realtime can't break inserts:** `socket.ts` `emitToAdmins` is fire-and-forget inside try/catch.
- **Public GET endpoints:** `no-store` and unmetered — cheap and safe for 500 students polling form definitions.
- **QR token security:** 12–32 chars of `[A-Za-z0-9_-]` (`packages/shared/src/index.ts` `QR_TOKEN_PATTERN`) — not guessable at any meaningful rate.
- **Process robustness:** graceful shutdown plus uncaught/unhandled handlers in `server.ts`; JSON body limit 100 kB.

---

## Summary of what actually needs doing

| Item | Priority | When |
|---|---|---|
| Production env trio (`NEXT_PUBLIC_API_URL` at build, `PUBLIC_URL` before QRs, `WEB_ORIGIN`) + one end-to-end test scan | **Critical** | At deployment, before printing QRs |
| `trust proxy` / `CF-Connecting-IP` keying (or WAF rate limiting on the two public POSTs) | Medium | Before production; safe to bypass for a 500-student event |
| Freeze form field schema before doors open | Low | Event-day discipline |
| Background-Sync drain for Android (spec-vs-build delta) | Low / optional | Only if wanted |
| Manifest `start_url`/`scope` alignment | Low | Anytime |
