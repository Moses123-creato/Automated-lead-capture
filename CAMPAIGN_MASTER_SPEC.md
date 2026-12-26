# Campaigns Page — Master Build Spec

**Route:** `/dashboard/campaigns` (plus in-page anchor `#create-campaign`)
**Audience:** Implementation agent picking up the Campaigns page without prior chat context.
**Status:** Ready to implement. Read this entire document and the reference files listed in §2 before editing anything.

---

## 1. Mission

Replace the current Campaigns placeholder page with the real Campaigns page for the Lead Capture Engine.

The page must:

- Be simple and focused on exactly **two content sections**:
  1. **Create a campaign** — a working name-only creation form plus an illustrative, animated demo diagram that shows how a campaign comes together.
  2. **Created campaigns** — every real campaign returned by the API, with a lead count, created date, and direct actions.
- Create campaigns through the real `POST /api/campaigns` endpoint and show the API-returned campaign immediately.
- Delete campaigns only when they have zero leads; campaigns with leads are blocked with a clear explanation and no `DELETE` request.
- Use the existing admin API for every read and write: campaign list, exact per-campaign lead counts, create, and delete.
- Use the existing Socket.IO realtime layer so per-campaign lead counts update live and the live badge is real.
- Keep every campaign navigation path direct: Overview and Leads controls that lead to campaigns must land on `/dashboard/campaigns` or `/dashboard/campaigns/:id` in one step, with no intermediate page, no redirect chain, and no `CreateCampaignModal`.
- Match the existing dark-glass design system, UI primitives, loading/empty/error states, accessibility rules, and reduced-motion behavior.
- **Not** add analytics, KPI rows, charts, filters, mock campaigns, fake counts, dead controls, public-form actions, backend changes, or new dependencies.

---

## 2. Reference Files The Agent Must Read

Read these in order before coding. Do not rely on this spec alone for component APIs or styling.

### 2.1 Authoritative product, design, and guardrail documents

1. **`design-master-spec.md`**
   - Product/API/design authority. Pay special attention to:
     - §6 brief: campaign creation and dashboard scope.
     - §12 Campaigns line (~120): campaign grid/list cards with name, created date, lead count, QR/open/copy quick actions, `New campaign` action; create campaign via `POST /api/campaigns`; delete rules (blocked when campaign has leads); empty-state onboarding CTA.
     - §12 Campaign detail line (~121): rename, QR panel, form editor, live preview, delete rules. **That is a separate sub-page build.** Do not implement or claim those features on the Campaigns list page.
     - §13: responsive, accessibility, focus, touch targets, reduced motion.
     - §14 Guardrails: A1–A8, especially real data only, no backend contract/schema changes, no new dependencies, no commits.
2. **`DESIGN_SYSTEM.md`**
   - Tokens, glass surfaces, typography, motion, elevations, z-index, focus rings, button rules, modal/confirm dialog rules, toasts, empty states, skeletons, responsive rules, accessibility, governance.
   - Never invent alternative tokens/classes when an existing primitive or class fits.
   - Primary button rule: flat pure-white background with black text; use it once per view for the main action.
3. **`ANALYTICS_MASTER_SPEC.md`**
   - Structure/detail-level reference only. Do not copy analytics content, metrics, or filters onto this page.

### 2.2 Data, API, and shared contracts (read-only)

4. **`apps/web/src/lib/api.ts`**
   - DTOs: `CampaignDTO` (`id`, `name`, `fieldSchema`, `createdAt`, `updatedAt`), `LeadDTO`, `LeadListResponse` (`pagination: { page, pageSize, total, totalPages }`), `LeadQueryParams`, `FieldDefinition`.
   - Functions: `listCampaigns(token, signal?)`, `createCampaign(token, name)`, `listLeads(token, params, signal?)`, `publicFormUrl(campaignId)`, `qrDownloadFilename(campaign)`, `ApiError`.
   - `listLeads` accepts `campaign` and `pageSize` as query params.
5. **`apps/web/src/lib/auth.ts`**
   - `lce.token`, `getToken`, `clearToken`. Follow the existing 401 → clear token + redirect `/login` behavior.
6. **`apps/web/src/lib/realtime.ts`**
   - `useRealtime()`, `useLeadStream(listener)`, `RealtimeStatus`, `LeadListener`, reconnect behavior.
   - Reuse the existing provider; do not create another socket.
7. **`apps/web/src/lib/format.ts`**
   - `formatLongDate`, `formatNumber`, `truncateText`, etc. Use `formatLongDate` for campaign creation dates.
8. **`packages/shared/src/index.ts`**
   - Read-only contract reference:
     - `campaignCreateSchema`: `name` is a trimmed string, min 1 (`Campaign name is required.`), max 200 (`Campaign name must be 200 characters or fewer.`).
     - `DEFAULT_CAMPAIGN_FIELD_SCHEMA`: 10 starter fields — first name, last name, date of birth, email, country, course of study, program, level of education, academic referee, consent.
     - No uniqueness constraint on campaign names.
9. **`apps/api/src/routes/campaigns.ts`**
   - Read-only contract reference:
     - `GET /api/campaigns` → `200 { campaigns }`, ordered `created_at DESC`.
     - `POST /api/campaigns` `{ name }` → `201 { campaign }`, always stores `DEFAULT_CAMPAIGN_FIELD_SCHEMA`.
     - `DELETE /api/campaigns/:id` → `204`; if the campaign has leads → `409` with code `CAMPAIGN_HAS_LEADS`, message `Campaign has leads and cannot be deleted.`, `details: { leadCount }`; missing → `404`.
     - `GET`/`PATCH` detail routes exist but are not needed by this page.
10. **`apps/api/src/routes/leads.ts`**
    - Read-only reference. Confirms `GET /api/leads` supports `campaign=<uuid>`, `page`, and `pageSize` (min 1, max 100), and returns exact `pagination.total`.
11. **`apps/api/src/routes/public-campaigns.ts`**
    - Read-only reference. Public form fetch/submission API exists, but the public form UI `/f/:id` is **not built** (Gate 4). See §3.

### 2.3 Existing pages, components, and patterns to copy

12. **`apps/web/src/app/dashboard/campaigns/page.tsx`**
    - Current placeholder to replace. Preserve `export const instant = false;`.
13. **`apps/web/src/app/dashboard/campaigns/[id]/page.tsx`**
    - Existing campaign detail placeholder. Do not implement it here; keep it as the direct `Open campaign` destination.
14. **`apps/web/src/app/dashboard/leads/page.tsx`**, **`apps/web/src/app/dashboard/leads/loading.tsx`**, **`apps/web/src/components/leads/LeadsView.tsx`**
    - Route conventions: server page wrapping a client view in `Suspense`, `export const instant = false;`, route-level loading skeleton.
    - Abortable fetches, stale-request safety, error/retry UI, 401 handling, live socket merging, `LivePill`, Refresh button.
15. **`apps/web/src/components/export/ExportView.tsx`**
    - Recent example of a real dashboard page with request states and live counts.
16. **`apps/web/src/components/overview/CreateCampaignModal.tsx`**
    - Existing name-only create modal. Read it for API/error/401 behavior, then retire it per §7. Do not keep it in the final tree if orphaned.
17. **`apps/web/src/components/overview/OverviewView.tsx`**, **`Onboarding.tsx`**, **`ShareCard.tsx`**, **`TopCampaignsCard.tsx`**
    - Existing Overview campaign triggers to convert to direct links in §7.
    - `ShareCard.tsx` also shows the existing QR generation/download pattern (`QRCode.toDataURL` with `width: 264`, `margin: 1`, `errorCorrectionLevel: "M"`; download via temporary anchor using `qrDownloadFilename(campaign)`). Reuse the same settings and helpers for the card QR download.
18. **`apps/web/src/components/overview/LeadDrawer.tsx`**
    - Add the direct `Open campaign` link here per §7.
19. **`apps/web/src/components/layout/Sidebar.tsx`**, **`Topbar.tsx`**, **`DashboardShell.tsx`**
    - Campaigns route already exists; no sidebar/topbar route changes should be required. Topbar treats `/dashboard/campaigns/...` as campaign detail under the Campaigns section.
20. **`apps/web/src/components/loading/LeadsSkeleton.tsx`**, **`OverviewSkeleton.tsx`**, **`ExportSkeleton.tsx`**
    - Skeleton structure and class conventions.

### 2.4 UI primitives and design tokens (read exact prop types before use)

21. **`apps/web/src/components/ui/`**:
    - `Button.tsx` (`Button`, `IconButton`, `buttonVariants`), `Glass.tsx` (`GlassCard`, `GlassPanel`), `PageHeader.tsx`, `ChartCard.tsx` (`ChartHeading` may be used for section/card headings if it fits; do not add charts), `Modal.tsx`, `ConfirmDialog.tsx`, `FormFields.tsx` (`Input`), `EmptyState.tsx`, `Skeleton.tsx`, `Toast.tsx` (`useToast`), `CopyButton.tsx`, `Badges.tsx` (`LivePill`), `index.ts`.
    - **`ConfirmDialog` always renders Cancel + Confirm.** For the blocked-delete state (campaign has leads), use a plain `Modal` with a single `Close` button — never a fake confirm button.
    - **`CopyButton`** defaults to `variant="glass"`, `size="sm"`; pass explicit props for consistency. Use its real clipboard behavior and error/toast handling; no custom fake copy state.
    - **`IconButton`** requires an accessible label.
22. **`apps/web/src/app/globals.css`**
    - Design tokens and existing utility/component classes. Confirmed accent tokens include `--accent: #4f7cff`, `--accent-2: #37d5ff`, `--accent-grad`. Use existing tokens only; add minimal Campaigns-specific CSS (flow animations) only where utilities are not enough.
23. **`apps/web/package.json`**
    - Confirms available dependencies including `qrcode`, `lucide-react`, `socket.io-client`. **Do not add dependencies.**

### 2.5 Background / non-authoritative

- `product brief.md` contains broader product context if needed; `design-master-spec.md` and `DESIGN_SYSTEM.md` win.
- Ignore `node_modules/`, `.next/`, `glassmorphism-reference/`, and `modern_ui_design_system_reports (1).txt` for implementation decisions.

---

## 3. Hard Guardrails (Must Not Violate)

From `design-master-spec.md` §14:

- **A1 — Scoring is not implemented.** Nothing on this page displays scores. Never fabricate scores, "hot lead" flags, or performance ratings.
- **A2 — Status is read-only.** Nothing on this page displays or edits lead status, pipeline, conversion, or funnel metrics. Do not add status badges to campaigns — campaigns have no status field.
- **A3 — Real data only.** Every campaign, lead count, date, and field count comes from the real API. No mock campaigns, invented counts, placeholder cards presented as data, or fake live events. The workflow diagram uses static generic step copy only and must be clearly labelled as an illustrative demo; it is not a campaign record or live activity feed.
- **A4 — No backend contract/schema changes without approval.** Do not add endpoints, columns, aggregate counts onto `CampaignDTO`, change validation limits, or modify shared schemas. Use existing `GET /api/campaigns`, `GET /api/leads?campaign=...&page=1&pageSize=1`, `POST /api/campaigns`, and `DELETE /api/campaigns/:id`.
- **A5 — Auth.** Admin JWT lives in `localStorage` under `lce.token`. Use existing helpers; on 401 clear token and redirect to `/login`.
- **A6 — Dark mode only.** Match existing tokens and glass surfaces; no light theme.
- **A7 — Dependencies.** `qrcode`, `lucide-react`, `socket.io-client`, etc. are already installed. Do not add packages.
- **A8 — Do not commit.** Leave changes uncommitted.

Additional hard rules for this page:

- **No analytics.** Exactly two content sections. No KPI row, no stat cards, no charts, no trend/score/status/conversion blocks, no campaign filters, no search, no sort tabs, no total-leads roll-up. Per-card lead count and field count are required metadata, not analytics.
- **No dead controls.** Every visible button/link must do real work or navigate directly to a real route. No placeholder button, no fake menu, no `href="#"`.
- **No public form link on this page yet.** The public form UI route `/f/:id` is Gate 4 and does not exist in the repo. Do not add an `Open form` button/anchor on the Campaigns page. `Copy link` and `Download QR` are allowed because they use real helpers (`publicFormUrl`, `qrDownloadFilename`, `qrcode`) and do not navigate; existing Overview `Open form` links are outside this page and must not be extended here.
- **Campaign detail is a separate pass.** `/dashboard/campaigns/[id]` currently exists as a placeholder. Link `Open campaign` directly to it, but do not implement rename/form editor/QR panel on the list page and do not claim those features are already delivered.
- **Delete safety.** Never send `DELETE` while the lead count is loading or unavailable, or when a known count is greater than zero. Check the known count first; still handle a `409` race from the API.
- **Primary button.** The `Create campaign` submit button is the single primary action on this page (pure white flat background, black text). Campaign-card actions use glass/ghost/danger treatments, not primary.
- **Preserve `export const instant = false;`** on the client-rendered Campaigns page to satisfy Next.js Cache Components validation.
- **Direct routing.** No `/dashboard/campaigns/new`, no modal on Overview, no redirect chains or intermediate pages. See §7.

---

## 4. Current Repo Facts

- Working directory: `/home/moses/projects/lead-capture-engineV0`.
- Git repo has uncommitted work only; do not commit.
- Dev servers are normally started from the repo root with `npm run dev`:
  - Web: `http://localhost:3001` bound to `127.0.0.1` (`next dev -H localhost -p 3001`)
  - API: `http://localhost:4000` bound to `127.0.0.1`
  - Dev log: `/tmp/opencode/lce-dev.log`
  - The web server may be stopped after earlier work (exit 143); restart `npm run dev` before browser verification. The API may still be listening on port 4000.
- Admin credentials are in `.env` / DB: `adeyemoses089@gmail.com` / `12345678`.
- Current dev DB:
  - 1 campaign: **Open Day — Lagos 2026**, id `aa643d77-3249-474d-bba9-898f9ce2ea07`, with 10 fields (`DEFAULT_CAMPAIGN_FIELD_SCHEMA`).
  - Exactly 10 seeded leads, all `score: null`, `status: "new"`, created in December 2026 (today is 2026-12-25 in the dev environment).
  - Expected Campaigns page state with seeded data: one real card for that campaign showing **10 leads** and **10 fields**, a formatted created date, and actions. No analytics widgets.
- Current Campaigns route:
  - `apps/web/src/app/dashboard/campaigns/page.tsx` renders `PagePlaceholder` with `Megaphone`, overline `CAMPAIGNS`, title `Campaigns`, description `Create and manage the campaigns that collect your leads.`
  - `apps/web/src/app/dashboard/campaigns/[id]/page.tsx` renders a `PagePlaceholder` detail screen (`Campaign detail`).
- Existing dashboard routes:
  - `/dashboard`, `/dashboard/leads`, `/dashboard/campaigns`, `/dashboard/campaigns/[id]`, `/dashboard/analytics`, `/dashboard/qr`, `/dashboard/export`.
- Sidebar already has `{ label: "Campaigns", href: "/dashboard/campaigns", icon: Megaphone }` (direct link).
- Topbar maps `/dashboard/campaigns` → `Campaigns`; `/dashboard/campaigns/...` → parent `Campaigns`, title `Campaign detail`.
- Existing campaign links/triggers in the app today:
  - `TopCampaignsCard`: `View all` links to `/dashboard/campaigns`; each row calls `router.push("/dashboard/campaigns/<id>")`. Both are already direct — leave them working.
  - `OverviewView`: header `New campaign` button opens `CreateCampaignModal`; `Onboarding` primary CTA calls the same modal opener; `ShareCard` quick action `New campaign` calls the same modal opener. `CreateCampaignModal` only supports a campaign name via `POST /api/campaigns`.
  - `LeadsView`: campaign column is plain text inside a clickable row; the no-leads empty state links `Go to Overview` → `/dashboard`. There is currently no direct campaign-page CTA on Leads.
  - `LeadDrawer`: displays the campaign name in the lead header; no direct campaign link yet.
- Existing backend API contract (read-only):
  - `GET /api/campaigns` → `{ campaigns: CampaignDTO[] }`, newest first.
  - `POST /api/campaigns` `{ name }` → `201 { campaign }` with default 10-field schema.
  - `DELETE /api/campaigns/:id` → `204`; `409 CAMPAIGN_HAS_LEADS` with `details.leadCount` when leads exist; `404` if missing.
  - `GET /api/leads?campaign=<uuid>&page=1&pageSize=1` → `{ leads, pagination }`; use `pagination.total` for an exact campaign lead count.
  - Public form page `/f/:id` does not exist yet (Gate 4). Public API routes exist.
- Socket.IO event: existing `useLeadStream` receives real `lead:created` `LeadDTO` events with `campaignId`.

---

## 5. Data, API, and State Architecture

### 5.1 Loading campaigns and exact lead counts

- `CampaignsView` (client component) owns the campaigns list, per-campaign lead counts, list loading/error state, refresh state, and delete dialog state.
- On mount (and on Refresh):
  1. Require a token via `getToken()`. If missing, `clearToken()` and `router.replace("/login")`.
  2. Call `listCampaigns(token, signal)`. Use an `AbortController`; ignore aborted results; guard against stale responses overwriting newer state.
  3. For each returned campaign, fetch its exact count with `listLeads(token, { campaign: campaign.id, page: 1, pageSize: 1 }, signal)`. Read `pagination.total`. Do **not** use `fetchOverviewSnapshot` for counts — it is capped at 5,000 leads and can under-report.
  4. Use `Promise.allSettled`-style isolation so one failed count does not fail the whole list. Requests run in parallel; counts can appear as they resolve or together, but partial failures must be visible and honest.
- State shapes (suggested):
  - `campaigns: CampaignDTO[] | null`
  - `counts: Record<string, number | undefined>` (undefined while loading or unavailable)
  - `countErrors: Record<string, string | undefined>` (or a per-card status map)
  - `listError: string | null`
  - `loading: "initial" | "refresh" | null`
- Honest count display:
  - While loading: show a small skeleton/placeholder (`…`) in the card for the lead count.
  - Loaded: `formatNumber(count)` + `lead`/`leads`.
  - Unavailable: show `—` or `Unavailable` with an accessible label (`Lead count unavailable`), and offer a real per-card `Retry` that re-fetches only that count. **Never show `0` when the count is unknown or failed.**
  - If the count is unavailable, disable/hide the `Delete` action with an accessible explanation (`Lead count unavailable — refresh before deleting`). Do not issue a `DELETE` without a confirmed zero count.
- Ordering: render campaigns in API order (newest `createdAt` first). Do not re-sort by name or lead count. After creating, prepend the API-returned campaign. After deleting, remove it.
- Duplicate names are allowed by the backend; never dedupe or block duplicates client-side. React keys use `campaign.id`.
- Refresh:
  - Section header includes `LivePill` and a `Refresh` button (loading state while refreshing, disabled while a refresh is in flight).
  - Refresh re-fetches the list and all counts. Preserve the current list on background/refresh failures and show a non-blocking error/retry notice instead of blanking the page.
- Initial-load failure:
  - Show an error panel in the Created campaigns section (`Couldn't load campaigns.` + real `Retry` button). Do not show the empty state. The Create a campaign form remains usable.
  - If a create succeeds while the list was in an error/empty state, use the returned campaign immediately (prepend/replace as appropriate) and trigger a list refresh so other campaigns are reconciled. Never lose a newly created campaign.
- 401 from any request: clear token and redirect to `/login` via `router.replace`. Do not leave a spinner stuck.

### 5.2 Creating a campaign

- Endpoint: `POST /api/campaigns` with `{ name }` only.
- Client normalization: trim the name before submitting; validate non-empty after trim; max 200 characters. The server repeats trim + validation, so submit the trimmed string.
- Do not send fields, lead counts, or invented metadata with the create request. The backend always assigns `DEFAULT_CAMPAIGN_FIELD_SCHEMA` (10 fields).
- On success:
  - Use the API-returned `campaign` object (never construct a local fake campaign).
  - Add it to the top of the list with an immediate known lead count of `0` (it was just created and has no leads).
  - Clear the input and show the success state (see §6.2).
  - Show a real toast (`Campaign created`) and a success panel with direct links to the new campaign.
  - Do not auto-navigate away from the page. The user chooses `Open campaign` or `Create another`.
- On failure:
  - 401 → clear token + `/login`.
  - Validation/API error → show `ApiError.message` inline in a `role="alert"` message near the input; preserve the typed name; re-enable submit.
  - Network/unknown error → show `Couldn't create campaign. Check your connection and try again.` (or API message), preserve the name, keep the submit button usable.
- Double-submit prevention: disable submit and show loading spinner while the request is pending; ignore repeat submit events.
- No optimistic insertion: the campaign card appears only after a successful `201` response.

### 5.3 Deleting a campaign

- The action opens a dialog; it never deletes directly on the first click.
- Decision logic:
  - If the campaign's lead count is **unknown/loading**: action is disabled with explanation; no dialog and no API call.
  - If the known count is **> 0**: open a plain `Modal` (title `Campaign can't be deleted`; body uses exact guardrail copy; single `Close` button). **No `DELETE` request is sent.** Use correct pluralization:
    - `1 lead is attached; campaigns with leads can't be deleted.`
    - `10 leads are attached; campaigns with leads can't be deleted.`
    - General: `{n} lead(s) {is/are} attached; campaigns with leads can't be deleted.`
  - If the known count is **0**: open `ConfirmDialog` with `tone="danger"`, title `Delete campaign?`, a description naming the campaign and stating it will be permanently removed, confirm label `Delete campaign`. While confirming, pass `loading`; cancel/close is disabled while loading through the primitive's loading behavior.
- On confirm:
  - Call `DELETE /api/campaigns/:id` with the admin token (`fetch` or a small local helper using the existing `API_URL`/auth conventions; do not modify the backend). Note: `deleteCampaign` is not in `api.ts` today; if you add a client helper, add only the real `DELETE /api/campaigns/:id` call and keep it consistent with `ApiError` handling in `api.ts`. Do not invent extra behavior.
  - `204`: remove the campaign from state and counts, close the dialog, show toast `Campaign deleted`.
  - `409 CAMPAIGN_HAS_LEADS`: a lead arrived between load and delete. Close the confirm dialog, update that campaign's count from `details.leadCount`, show the blocked-deletion modal/copy with the real count, and keep the campaign in the list. Never remove it.
  - `404`: treat as already gone — remove the card and show a toast; refresh the list to reconcile.
  - Other error: keep the campaign, close or keep the dialog with an error message/toast and preserve a retry path (`Couldn't delete campaign. Try again.`). No optimistic removal.
  - 401 → clear token + `/login`.
- If a card has a per-count error and the user cannot delete it, the retry control for that count must work.
- Deleting a seeded/real campaign with leads is never allowed; tests must not attempt to bypass the guard.

### 5.4 Copy link and QR download

- `Copy link`:
  - Use the shared `CopyButton` with `value={publicFormUrl(campaign.id)}`, `label="Copy link"`, `variant="glass"`, `size="sm"` (or size `md` on mobile for touch target; keep visual consistency).
  - Must actually copy the link to the clipboard and surface the real copied state. On clipboard failure show a real error toast via `onError`; do not pretend it succeeded.
  - This control must not navigate.
- `Download QR`:
  - Generate the PNG on the client from `publicFormUrl(campaign.id)` using the same `QRCode.toDataURL` settings as `ShareCard.tsx` (`width: 264`, `margin: 1`, `errorCorrectionLevel: "M"`).
  - Download filename must be `qrDownloadFilename(campaign)` via a temporary anchor and click; remove the anchor afterward.
  - Show a loading/disabled state while generating (per-card pending state or shared pending set); prevent duplicate clicks.
  - On failure, show a real error toast (`Couldn't generate QR code. Try again.`); do not download an empty/broken file. Do not navigate.
  - Do not generate QR codes during SSR; generate on click (or in an effect if previewing, but no preview is required here).
- No `Open form` button on this page. Do not render an anchor to `/f/:id` from the Campaigns page. The copied link/QR target becomes live when Gate 4 ships; this is documented and tested only through the real helpers.

### 5.5 Live updates

- Use the existing realtime layer (`useLeadStream` and/or `useRealtime`) inside `RealtimeProvider`; do not open another socket.
- Render `<LivePill status={realtime.status} onClick={handleLivePillClick} />` in the Created campaigns section header. The pill state must reflect the real socket status (`live` / `reconnecting` / `offline`).
- On a real `lead:created` event:
  - If `lead.campaignId` is in the current list and its count is numeric, increment that campaign's count by 1 (do not add the lead elsewhere or mutate other counts).
  - If the campaign is unknown (for example, created in another tab), trigger a silent refresh of the list/counts.
  - Guard against double-counting the same lead id within the mounted session (e.g. a `seenLeadIds` ref) and ignore events for campaigns being deleted; reconcile with authoritative counts on refresh/reconnect.
  - Do not flash the whole list to skeletons for a live event.
- On `reconnectCount` changes (after initial mount), silently re-fetch the campaign list and counts to reconcile missed events. On LivePill click, call `reconnect()` and trigger a silent refresh.
- Unmount cleanly: abort fetches, clear timers, and let the existing subscription cleanup run.

---

## 6. Page Structure, Content, and Design

The page has a header and **exactly two sections**. Use `GlassCard` surfaces and existing spacing/typography conventions within `DashboardShell`. No `variant="glow"` on the outer creation card; keep glow confined to the workflow diagram. No page-level analytics.

### 6.1 Page shell

- `PageHeader`:
  - Overline: `CAMPAIGNS`
  - Title: `Campaigns` (the page `<h1>`)
  - Description: short and honest, e.g. `Create a campaign and manage the ones you've launched.` Do not promise unavailable features.
  - No extra KPI chips or analytics badges.
- Main content order:
  1. Section `Create a campaign` (`<section id="create-campaign" aria-labelledby="create-campaign-heading">`, with scroll margin for the sticky Topbar, e.g. `scroll-mt-24`).
  2. Section `Created campaigns`.
- Vertical gap between sections consistent with other dashboard pages (~`space-y-6` / design tokens).
- `page.tsx` wraps `<CampaignsView />` in `<Suspense fallback={<CampaignsSkeleton />}>`, matching the Leads page pattern, and keeps `export const instant = false;`.

### 6.2 Section 1 — Create a campaign

Use a single `GlassCard` containing the heading, the working form, and the demo workflow diagram.

**Header**

- `<h2 id="create-campaign-heading">Create a campaign</h2>`
- Eyebrow/label: `NEW CAMPAIGN` (optional, consistent with existing card headings).
- Short helper copy: `Name your campaign. It starts with a 10-field lead form and is ready to open as soon as you create it.` (Wording must not claim form editing is on this page.)

**Layout**

- Desktop: form row at the top left; diagram spans the card below it. Keep the section compact and airy; do not split into multiple cards.
- Form row: single-line layout on wide screens (`label + input + primary button` or stacked label/input with button to the right), stacking cleanly on mobile.
- Diagram below the form, separated by subtle spacing/hairline; `figure` with `<figcaption>`.

**Create form**

- Field label: `Campaign name` (use existing `Input` primitive with proper label association; required).
- Input attributes/props:
  - `value` controlled by local state.
  - `maxLength={200}`.
  - `required`, `autoComplete="off"`, placeholder example such as `e.g. Open Day — Lagos 2026` (this is an example, not prefilled data).
  - `aria-invalid` and `aria-describedby` wired to helper and/or inline error.
- Helper text: `1–200 characters. Every campaign starts with a 10-field lead form.` Optionally show a muted live character count (`n / 200`); it must be real and not announce noisily on every keystroke.
- Submit button: `Create campaign` with a lucide `Plus` icon, primary white flat style, disabled + loading while submitting. Prevent double-submit.
- Client validation:
  - Empty or whitespace-only after trim → inline error `Campaign name is required.` near the field (`role="alert"`), no API request, focus remains usable.
  - Names are trimmed before submit; do not block duplicates; do not silently truncate a user's name (the input's `maxLength` limits typing; still show server-side validation errors if they occur).
- Error placement: inline error text directly under the field, associated via `aria-describedby`; preserve the input on error; error must be announced (`role="alert"`).
- 401 handling: clear token, redirect `/login`.
- After success, switch the form area to a success panel (or show a compact panel in its place):
  - Check icon (lucide `CheckCircle2` or similar), heading/status `Campaign created`, the created campaign name (wrap long names), and a brief line such as `It's ready with a 10-field lead form.`
  - Actions:
    - `Open campaign` — primary-style link directly to `/dashboard/campaigns/${campaign.id}` (or a glass link if the page already used its primary; at this point the form is replaced, so the success primary action may be `Open campaign`). No intermediate route; no modal.
    - `Create another` — glass button that clears the success state, resets the form, and focuses the name input. Updates the URL/anchor state without leaving the page.
  - Announce success via toast (`Campaign created`) and accessible status semantics (`role="status"` or focus moved to the success heading). The new campaign card also appears at the top of Created campaigns (optionally with a one-shot highlight ring that does not shift layout; disable animation under reduced motion).
  - Do not auto-navigate to the campaign detail page.

**Workflow demo diagram**

Purpose: a simple, animated visual demonstration of the full campaign workflow. It is illustrative UI explanation, not real campaign data. It has **no buttons/links inside steps**, no fake campaign names, fake counts, or fake activity.

- Heading inside the figure/diagram block (use `<h3>`): `How a campaign comes together`
- Small visible label: `DEMO FLOW` or `Illustrative workflow` so it is clear this is a demonstration, not live data.
- Four ordered steps, rendered as a semantic `<ol>` with one `<li>` per step (use a numbered node plus title and one-line description; lucide icons only if useful):
  1. **Name it** — `Give your campaign a clear, recognisable name.`
  2. **Create it** — `We save it instantly with a 10-field starter lead form.`
  3. **Shape and share** — `Open the campaign to tailor its form and get its link or QR code.` (description only; actual editing belongs to Campaign detail, sharing uses real link/QR helpers)
  4. **Gather leads** — `Share it. New submissions appear live and update the campaign's count.`
- Layout:
  - Wide desktop (≥1024px): four equal steps in one horizontal row with connectors running left → right between node 1→2→3→4.
  - Narrower screens (<1024px, including 390px mobile): single vertical column with connectors running top → bottom; text left-aligned/readable; no horizontal scroll.
  - Keep all step copy visible at all times; animation must never be required to read content.
- **Automated flowing glowing lines** (the signature visual):
  - Connectors are decorative (`aria-hidden="true"`), drawn between consecutive steps with thin luminous tracks using existing accent tokens (`--accent`, `--accent-2`) and subtle blur/glow, placed on top of the dark glass surface.
  - Each connector has a base gradient line at rest plus an animated luminous pulse/highlight that travels along the track continuously in the workflow direction, staggered by step so the light reads as one automated flow from step 1 through step 4. Example implementation: connector track with a moving gradient highlight (`translateX` on desktop, `translateY` on mobile) inside an overflow-hidden track, with soft `drop-shadow`/glow; each step's numbered node gets a synced glow pulse timed to the flow arrival.
  - Implementation constraints:
    - Pure CSS/SVG, no `requestAnimationFrame` loop, no animation library, no JS timers.
    - Animate only compositor-friendly properties (`transform`, `opacity`; small glow on tiny pulse elements is fine). Do not animate layout properties or cause container resizing/overflow.
    - Keep the glow restrained and readable; not a full-screen effect. Text/controls stay high contrast. The diagram must remain legible in a screenshot without animation.
    - If practical, pause animations when the diagram is offscreen (e.g. a tiny IntersectionObserver toggling a `data-paused` attribute + `animation-play-state: paused`, cleaned up on unmount). Do not block readability if this is omitted.
  - **Reduced motion:** under `@media (prefers-reduced-motion: reduce)`, disable all diagram animations/pulses/transitions; show static graded connector lines and static numbered nodes at full visibility. No blinking, no moving lights, no content hidden. Confirm computed styles show no running animation.
  - Prefer a component-scoped class namespace (e.g. `.campaign-flow-*`) and keyframes in `apps/web/src/app/globals.css`, with a reduced-motion override.
- Accessibility of the diagram:
  - `<figure>` with `<figcaption>` containing the demo label/caption (may be visually integrated).
  - Ordered list gives natural reading order to screen readers: step 1 → 2 → 3 → 4. Connectors/pulses are `aria-hidden`. Do not put `role="img"` on the list or hide the text.
  - No misleading interactive affordances: steps are not buttons/links and have no hover state that implies clickability.

**Anchor / focus behavior for `#create-campaign`**

- The section exists at `id="create-campaign"` with sufficient `scroll-margin-top` for the sticky Topbar.
- On mount, and on `hashchange`, if `window.location.hash === "#create-campaign"`:
  - Scroll the section into view and focus the campaign name input (with `preventScroll` after scrolling if needed to avoid fighting). Use `behavior: "auto"` or smooth only when `prefers-reduced-motion` is not set; simplest is auto.
  - This must work both on cross-page navigation from Overview (`/dashboard/campaigns#create-campaign`) and direct URL loads. Do not open any modal.
- If the success state is currently showing, the Create another action restores the form and focuses the input. When arriving via the hash, the default form state shows.
- The Created campaigns empty-state CTA also targets this section/form through a real anchor or shared handler (see §6.3). Ensure the URL hash stays consistent (`#create-campaign`) and focus lands on the name input.

### 6.3 Section 2 — Created campaigns

**Header row**

- `<h2 id="created-campaigns-heading">Created campaigns</h2>` or `Your campaigns`; pick one and keep it consistent with the page copy (prefer `Created campaigns` to mirror the user's requested section).
- Subtitle (optional short line): `Every campaign you've created, newest first.` — only if accurate and not cluttered.
- Right side, wrapping on mobile:
  - `LivePill` showing real realtime status, clickable to reconnect + refresh.
  - `Refresh` button with lucide `RefreshCw`, glass/ghost style, loading state, disabled while a refresh is in flight.
- Campaign count (e.g. `1 campaign` / `N campaigns`) is allowed as section metadata derived from the loaded campaigns array. Show it only when loaded; while loading show a skeleton/`Loading…`; never show a fake count. Do not add a total-leads roll-up.
- Do not add search, filters, sort controls, tabs, pagination, or analytics.

**Grid**

- Responsive grid of `GlassCard`s: 1 column on mobile, 2 columns from tablet/desktop widths where cards remain readable (e.g. `md:grid-cols-2`), constrained within the page container; no horizontal overflow.
- The **whole card is not a clickable link** (it contains nested actions). No nested interactive elements.
- Card order follows API order (newest first), with newly created campaigns prepended.

**Campaign card anatomy** (`.glass` card, `GlassCard`, padding consistent with other dashboard cards)

1. **Identity**
   - Small icon tile with lucide `Megaphone` (accent-tinted, consistent with dashboard tiles) + campaign name as `<h3>`.
   - Name uses real API value, wraps long words/strings (`break-words` / `min-w-0`), supports up to 200 characters without clipping or pushing actions out of the card. Do not truncate to an ambiguous short label; screen readers must get the full name.
2. **Metadata** — compact `<dl>` or equivalent metadata rows with subtle icons and muted labels. These are campaign properties, not analytics:
   - **Created:** `formatLongDate(campaign.createdAt)`.
   - **Leads:** exact total from `listLeads` (`formatNumber(count)` + `lead`/`leads`); while loading show a small skeleton/`…`; unavailable shows `—`/`Unavailable` plus a real `Retry` count control; never fake `0`.
   - **Fields:** `${campaign.fieldSchema.length} fields` (for seeded/default campaigns: `10 fields`). Use fieldSchema from the real DTO, not a hardcoded 10.
3. **Actions** (flex-wrap footer; visible text labels; lucide icons where helpful):
   - **`Open campaign`** — direct Next `Link` to `/dashboard/campaigns/${campaign.id}`; primary card action, styled as a glass/emphasized link button (not the page's white primary). No intermediary route or modal.
   - **`View leads`** — direct Next `Link` to `/dashboard/leads?campaign=${campaign.id}`; the Leads page already honors the `campaign` query filter. Must be URL-encoded.
   - **`Copy link`** — `CopyButton` as described in §5.4; real clipboard behavior, no navigation.
   - **`Download QR`** — real client PNG generation/download as described in §5.4; loading/error handling.
   - **`Delete`** — quiet danger action (e.g. `Button`/`IconButton` with `Trash2`, danger text styling, accessible label `Delete ${campaign.name}`). Not the white primary. Opens the delete flow in §5.3; disabled with explanation when the count is loading/unavailable.
   - No `Open form`, no rename, no form editor, no QR preview modal, no share-to-social, no analytics link on the card.
   - Action buttons must have at least a 40px touch target on mobile (use `size="md"` or equivalent padding; do not change global button primitives). They may wrap onto multiple lines on narrow screens; no overflow.

**Empty state** (only after a successful load returns zero campaigns)

- Use `EmptyState` (lucide `Megaphone` or similar):
  - Title: `No campaigns yet`
  - Description: `Create your first campaign above. It starts with a 10-field lead form and is ready to share.` (Only claim sharing in terms of what the campaign provides; do not imply the public form UI exists yet if you mention sharing. Keep it simple: `Create your first campaign above — every campaign starts with a 10-field lead form.`)
  - Action: a direct anchor/button `Create a campaign` that navigates to/focuses the `#create-campaign` form (scroll + focus name input). No dead CTA. No intermediate page.
- Do not show the empty state while initial loading or on initial-load error.

**Section states summary**

- Initial loading: list/card skeleton with real layout dimensions; section header count placeholder; workflow section and form already rendered and usable. No empty state flash.
- Loaded, zero campaigns: empty state above.
- Loaded, ≥1 campaigns: grid of cards.
- Initial error: error panel with `Couldn't load campaigns.` + `Retry`; no empty state; create form still works.
- Refresh error with existing data: non-blocking warning + retry; keep existing cards/counts visible until a successful refresh.
- Partial count failure: only affected card shows unavailable count + Retry; Delete disabled for it; other cards function normally.
- 401: redirect `/login`.

### 6.4 Responsive, motion, accessibility

- **Responsive**
  - Desktop 1440×1000: balanced layout, creation form/diagram readable, cards in 2 columns, no overflow.
  - Mobile 390×844: single column; form and button stack; diagram vertical; cards/actions wrap; body `scrollWidth` must not exceed viewport width; long campaign names (200 chars) wrap cleanly.
  - Modal content must fit mobile with scrollable body per existing Modal behavior.
- **Motion**
  - Use existing `rise`/transition conventions sparingly; respect `prefers-reduced-motion` globally and specifically for the flow diagram.
  - No layout-shifting animations, no flashing glows, no continuous animation outside the diagram. No performance-heavy loops.
- **Accessibility**
  - Headings: `h1` via `PageHeader`; section headings `h2`; card names and diagram subheading `h3`.
  - Form: visible label, required indication, linked helper/error via `aria-describedby`, `aria-invalid`, error `role="alert"`; submit focus/loading state; success status announced and focus moved appropriately; Create another returns focus to input.
  - Buttons/links: real `<button>`/Next `Link`; no clickable `<div>`; icon-only controls (e.g. Delete) have accessible names; external/route links use appropriate semantics.
  - Dialogs: use Modal/ConfirmDialog primitives; focus trap/restore, Escape/close rules per primitives; blocked dialog has a single clear `Close`; confirm dialog has cancel + danger confirm with loading.
  - Diagram: ordered list semantics + figcaption; decorative connectors `aria-hidden`; no animation required for comprehension; captions/labels visible.
  - Color is not the only indicator: unavailable count has text, blocked delete has explanatory text, delete confirmation names the campaign.
  - Live updates do not steal focus; LivePill keeps its existing accessible behavior. Avoid aggressive `aria-live` announcements for every count change.
  - Touch targets ≥40px on mobile; visible focus ring everywhere.
- **No dead controls / no placeholders** on this page. `PagePlaceholder` is no longer used by `campaigns/page.tsx`.

### 6.5 Files to create / modify

Create:

- `apps/web/src/components/campaigns/CampaignsView.tsx` — client orchestrator: list/count/refresh/delete/realtime state, anchor focus coordination, rendering the two sections.
- `apps/web/src/components/campaigns/CampaignWorkflowCard.tsx` — creation section shell, form, validation/error/loading, success panel, `#create-campaign`.
- `apps/web/src/components/campaigns/CampaignFlowDiagram.tsx` — semantic four-step demo `figure`/`ol` with animated glowing connectors and reduced-motion styling.
- `apps/web/src/components/campaigns/CampaignCard.tsx` — real campaign card + metadata + real actions (including QR download, copy, delete trigger).
- `apps/web/src/components/campaigns/DeleteCampaignDialog.tsx` (or equivalent) — blocked `Modal` + zero-lead `ConfirmDialog` + 409 race handling.
- Optional small helpers/components if they keep files readable (e.g. card grid/empty/error components). Avoid over-abstraction.
- `apps/web/src/components/loading/CampaignsSkeleton.tsx` — route/loading skeleton matching page layout.
- `apps/web/src/app/dashboard/campaigns/loading.tsx` — route-level loading UI.

Modify:

- `apps/web/src/app/dashboard/campaigns/page.tsx` — replace placeholder with real page: `export const instant = false;`, `<Suspense fallback={<CampaignsSkeleton />}><CampaignsView /></Suspense>`.
- `apps/web/src/app/globals.css` — add minimal campaign flow keyframes/classes + reduced-motion override only as needed. Prefer existing tokens/utilities for everything else.
- `apps/web/src/lib/api.ts` — **only if needed** for a real `deleteCampaign(token, id)` client helper matching existing `request`/`ApiError` conventions. Do not change existing DTOs, helpers, or endpoints. (Implementing the DELETE call directly in the component helper is fine; do not add unrelated API helpers.)
- Overview/Voice of the user routing changes (see §7):
  - `apps/web/src/components/overview/OverviewView.tsx`
  - `apps/web/src/components/overview/Onboarding.tsx`
  - `apps/web/src/components/overview/ShareCard.tsx`
  - Remove `apps/web/src/components/overview/CreateCampaignModal.tsx` if it becomes orphaned anywhere in the repo after these changes (grep to confirm; do not leave dead code). Do not remove unrelated Overview functionality.
- `apps/web/src/components/leads/LeadsView.tsx` — no-leads empty-state CTA to campaigns.
- `apps/web/src/components/overview/LeadDrawer.tsx` — direct `Open campaign` link.

Do **not** modify:

- Any backend file, shared schema, database, seed, auth middleware, or credential/env file.
- `/dashboard/campaigns/[id]/page.tsx` or campaign detail behavior.
- Sidebar/Topbar route definitions (already correct) or unrelated pages/components.
- Dependencies (`package.json` / lockfile).

---

## 7. Cross-Page Routing & Connections

**User requirement:** “from the overview page, lead page, the buttons that are leading to the campaign page should be directed straight to the campaign. It should not be a 4 or 3 page from the overview page. All connections should be made well.”

Interpretation: any control that creates/manages campaigns must take the user directly to the Campaigns page (and its create form) or a real campaign detail route, in one client navigation. No intermediate pages, no redirect chain, no legacy modal, no dead-end placeholder link, no `/dashboard/campaigns/new`.

**Required routing matrix**

| Source | Control (today) | Required target & behavior | Notes |
|---|---|---|---|
| Sidebar | `Campaigns` nav | `/dashboard/campaigns` direct (`Link`) | Already correct; verify unchanged. |
| Overview header | `New campaign` button (opens `CreateCampaignModal`) | Direct `Link` to `/dashboard/campaigns#create-campaign` | Convert to link styled with the existing button treatment; remove modal open state/handler usage. |
| Overview (no campaigns) | `Onboarding` CTA `Create your first campaign` | Direct `Link` to `/dashboard/campaigns#create-campaign` | Update props so the CTA is a real direct link; remove modal callback. |
| Overview | `ShareCard` quick action `New campaign` | Direct `Link` to `/dashboard/campaigns#create-campaign` | Remove `onNewCampaign` modal prop; keep other quick actions unchanged. |
| Overview | `TopCampaignsCard` `View all` | `/dashboard/campaigns` direct (`Link`) | Already correct; verify. |
| Overview | `TopCampaignsCard` campaign row | `/dashboard/campaigns/<row.id>` direct (`router.push`) | Already direct; verify and do not add an intermediate route. |
| Leads | No-leads empty state (`No leads yet`) `Go to Overview` | Replace with direct `Create a campaign` CTA to `/dashboard/campaigns#create-campaign` | Keep filtered-empty `Clear filters` behavior unchanged. Use a real link/anchor; note the form should focus via the hash behavior on Campaigns. |
| Leads | Lead drawer (`LeadDrawer`) campaign header | Add direct `Open campaign` link to `/dashboard/campaigns/${lead.campaignId}` | Real `Link`; visible accessible name; clicking navigates straight to detail (no modal/intermediate). |
| Campaign card | `Open campaign` | `/dashboard/campaigns/${campaign.id}` direct `Link` | Detail page is a separate build; link must resolve directly. |
| Campaign card | `View leads` | `/dashboard/leads?campaign=${campaign.id}` direct `Link` | Verify Leads page applies the campaign filter. |
| Campaign empty state | `Create a campaign` | In-page anchor/scroll + focus the `#create-campaign` name input | Keep URL hash `#create-campaign`; no intermediate page. |
| Campaign creation success | `Open campaign` | `/dashboard/campaigns/${created.id}` direct `Link` | Only after real creation success. |

**Rules**

- Use Next.js `Link` for route navigation (or existing direct `router.push` in `TopCampaignsCard`); never build chains like `/dashboard → button → campaigns` or use redirects to mask stale routes. No new route files.
- `CreateCampaignModal` must no longer be triggered anywhere. After converting the three Overview triggers, remove unused imports/state/handlers (`modalOpen`, `handleCreated`, `CreateCampaignModal`, and callback props that are now unused) and delete the component if grep shows no other usage. Do not leave background modal state or dead files.
- Keep each Overview trigger's existing visual weight/variant as much as possible when converting from button to `Link` (e.g. `buttonVariants(...)`). Do not redesign the Overview.
- Existing Overview `Open form` links (header/ShareCard quick action) point to the Gate 4 public form route. Do not add new ones; do not remove or alter them as part of this page unless a direct dependency breaks. They are outside the Campaigns page scope.
- Update `LeadsView`'s empty state only; do not restructure Leads filters, table, or drawer. Do not add a nested campaign link inside the clickable lead row — the drawer is the direct campaign entry point.
- After edits, grep the whole `apps/web/src` tree for `/dashboard/campaigns` and `CreateCampaignModal` to confirm every campaign navigation path is direct and no stale trigger remains.

---

## 8. Testing & Verification Requirements

### 8.1 Static checks

Run and pass:

```bash
npm run typecheck -w @lead-capture/web
cd apps/web && npx eslint .
```

(API/shared should remain untouched; no backend test changes needed. If you added a client-only `deleteCampaign` helper in `src/lib/api.ts`, typecheck/lint cover it. Do not modify backend tests or credentials.)

Also grep-check:

```bash
rg -n "CreateCampaignModal|/dashboard/campaigns/new" apps/web/src
```

Expected: no `CreateCampaignModal` imports/usage and no `/dashboard/campaigns/new` links (the file itself should be deleted if orphaned; mention "no matches" or only intentional references such as a comment-free result). Check there is no `<a>`/`Link`/button labeled `Open form` or href to `/f/` on the Campaigns page.

### 8.2 Manual/browser verification

Use the local Playwright setup outside the repo, e.g. `/tmp/opencode/verify-campaigns.mjs`; global Playwright path `/home/moses/.npm-global/lib/node_modules/@playwright/test/node_modules/playwright/index.mjs`; Chrome executable `/usr/bin/google-chrome`; headless args `--no-sandbox --disable-webgl --disable-webgl2 --disable-3d-apis --disable-gpu`; use `domcontentloaded`; login via `POST /api/auth/login` using env credentials and set `localStorage["lce.token"]`, or sign in through the UI. Verify at desktop **1440×1000** and mobile **390×844**. Save screenshots under `/tmp/opencode/shots/` and scripts under `/tmp/opencode/`; do not commit them.

1. **Page load**
   - Login → `/dashboard/campaigns` loads with `PageHeader`, then exactly two sections: Create a campaign and Created campaigns. No KPI row, no charts (`svg.recharts-surface` count 0), no search/filter/sort controls, no analytics copy.
   - Seeded campaign **Open Day — Lagos 2026** appears with **10 leads**, **10 fields**, formatted created date, and no fake campaigns or counts.
   - No console errors except an existing `/favicon.ico` 404 (if present) and no failed real API requests.
2. **Workflow demo diagram**
   - All four steps render in order with readable title/description and clearer visible demo/illustrative label.
   - Automated flowing/glowing CSS animation is present and running in normal motion (check computed animation names/styles on connector pulses or equivalent); it reads left→right on desktop, top→bottom on mobile; no layout shift/overflow.
   - Emulate reduced motion (`page.emulateMedia({ reducedMotion: "reduce" })`): all diagram animations are disabled/static, connectors and steps remain visible and readable; no element is hidden/opacity-0 waiting on animation.
   - Capture desktop and mobile screenshots including the diagram.
3. **Create campaign — validation & success**
   - Submit empty → inline `Campaign name is required.`, no network POST; whitespace-only (e.g. `"   "`) also rejected client-side or by API with inline feedback.
   - Type a valid name with leading/trailing spaces → submit → one real `POST /api/campaigns`; the request/trimmed name is correct; success panel/toast appears; form clears; the new card is prepended at the top with **0 leads** and **10 fields** and its real created date.
   - Test the 200-character max and that long names wrap without overflow/clipping (you may create and then delete a temp long-name campaign). Verify a duplicate name is allowed if you choose to test it (backend has no uniqueness rule) — do not add client-side duplicate blocking.
   - While submitting, button is disabled/loading and double-clicking sends only one POST.
   - `Open campaign` in the success panel navigates directly to `/dashboard/campaigns/<new-id>`; `Create another` returns to the form with focus in the name input.
   - Clean up every temp campaign created during verification (delete it through the UI/API when it has exactly 0 leads). Verify the list returns to its original seeded state; never delete or mutate the seeded campaign.
4. **Delete guardrails**
   - On seeded **Open Day — Lagos 2026** (10 leads), click Delete → blocked modal says exactly `10 leads are attached; campaigns with leads can't be deleted.` with a single Close action; **no `DELETE` network request** occurs; closing leaves the card intact.
   - On a temporary zero-lead campaign, click Delete → danger confirm dialog naming it; Cancel leaves it intact; Confirm sends one `DELETE`; on 204 the card disappears and toast `Campaign deleted` appears.
   - Race path: optionally stub only the test response for a zero-lead card's DELETE to return `409` with `{ leadCount: 1 }`, confirm the UI switches to the blocked message with `1 lead is attached...` and does not remove the card. Then clean up via the real DELETE if the underlying campaign really has 0 leads. (Do not create a permanent lead solely to test this unless you report it.)
5. **Card actions**
   - `View leads` on a campaign navigates directly to `/dashboard/leads?campaign=<id>`; Leads applies that campaign filter and returns real matching leads.
   - `Copy link` actually writes the real `publicFormUrl(campaign.id)` value to the clipboard (grant clipboard permissions in the test), updates the copied state, shows errors honestly if clipboard fails, and does not navigate.
   - `Download QR` triggers a real browser download; saved filename equals `qrDownloadFilename(campaign)` and the file is a non-empty valid PNG (check PNG signature). Button disables while generating; no navigation. Error path shows a toast if generation fails.
   - There is no `Open form` button or `/f/` link inside the Campaigns page.
6. **Live count + realtime**
   - `LivePill` reflects real socket status (`Live` when connected). Clicking it calls reconnect + refresh; refresh updates counts.
   - Preferred live test: create a temporary campaign through the UI, submit one real lead through the real public submission endpoint (`POST /api/public/campaigns/:id/leads` with a valid payload for the default schema), and observe the card count change from 0→1 without a page reload, without duplicate increments. Note: that temporary campaign then has a lead and cannot be deleted via API; report its ID/name as test data and do not touch the seeded campaign. If you choose not to leave test data, verify the socket subscription/code path and LivePill/refresh behavior instead and state that live-count data mutation was not exercised.
7. **Routing & focus matrix** (§7)
   - Use navigation tracking (final URL and any intermediate URL/frame navigations) to verify **direct** navigation with no intermediate pages, no redirect chains, and no `/dashboard/campaigns/new`/`/f/` routes:
     - Sidebar `Campaigns` → `/dashboard/campaigns` (one step).
     - Overview header `New campaign` → `/dashboard/campaigns#create-campaign`, with the Create section in view and the **name input focused**.
     - Overview `ShareCard` quick action `New campaign` → same direct target + focus.
     - Overview `Onboarding` CTA → same direct target + focus (test by intercepting the initial Overview API responses with a valid empty snapshot, or via code inspection if you cannot show it with seed data; report which).
     - Overview `TopCampaignsCard` `View all` → `/dashboard/campaigns`; campaign row → `/dashboard/campaigns/<id>` directly.
     - Leads no-leads empty state CTA → `/dashboard/campaigns#create-campaign` + form focus (intercept Leads API to an empty successful response for this test; restore afterwards). Filtered-empty state still offers `Clear filters`.
     - Leads drawer `Open campaign` → `/dashboard/campaigns/<campaignId>` directly.
     - Campaign card `Open campaign` → detail URL; success panel `Open campaign` → detail URL; no intermediate route.
     - Campaign empty state CTA → scrolls/focuses `#create-campaign` form (after temporarily deleting the only temp campaign with 0 leads or via state setup — do not delete the seeded campaign; you may verify via intercepting campaign list to empty for this UI state and report it).
   - Direct URL `/dashboard/campaigns#create-campaign` and back/forward navigation work; focus is not stolen while typing; `hashchange`/re-entry also scrolls and focuses.
8. **Mobile & responsive**
   - 390px: no horizontal body overflow (`body.scrollWidth <= window.innerWidth`, e.g. 390); diagram stacks vertically and fits; form stacks; cards/actions wrap; 200-char campaign name wraps; modals fit and scroll; touch targets adequate; capture screenshots.
   - 1440px: diagram horizontal, cards balanced, no overflow, screenshot.
9. **Error / 401 / loading states**
   - Invalid/missing token redirects to `/login`.
   - Intercept `GET /api/campaigns` with 500 → Created campaigns shows honest error + Retry; Retry recovers when the route is restored; Create form still works. No empty state before first load.
   - Intercept count request failure for one campaign → that card shows an unavailable count (not `0`), Delete disabled with explanation, Retry count works and enables Delete when zero.
   - Intercept create POST with 500 → inline error shown, typed name preserved, button re-enabled; retry works when restored.
   - Intercept DELETE with 500 → campaign stays, error surfaced, no optimistic removal.
   - Slow list fetch → list skeleton shown while workflow section/form remain usable; no layout jump to empty state.
   - 401 on create/delete/list → token cleared and `/login` shown.
10. **Accessibility checks**
    - Keyboard-only: tab through creation form (label/input/button), submit with Enter; focus moves to success state; Create another restores input focus; dialogs trap focus, Escape/Cancel/Close work, blocked modal has no fake confirm; card actions reachable in logical order.
    - Screen-reader text: input label/error/helper associations; alert/status announcements; diagram ordered list reads steps 1–4 and decorative connectors are hidden; buttons/links have unique accessible names (`Delete <campaign name>`); headings `h1 → h2 → h3`.
    - Reduced-motion screenshot and computed style check (see item 2).
11. **Static hygiene**
    - Grep confirms no leftover modal references/imports, no unused state/handlers, no `instant` removal, no new deps/backend edits, and no committed files. Check `git status`/`git diff --stat` to confirm changes are limited to this spec's files.
    - Save verification screenshots/scripts outside the repo and report their paths plus any test data left behind.

### 8.3 Definition of done checklist

- [ ] Campaigns page has exactly two content sections: Create a campaign and Created campaigns. No analytics/KPIs/charts.
- [ ] Create form works against real `POST /api/campaigns` with validation, trim, max 200, loading, inline errors, 401 handling, success state, toast, and real returned campaign.
- [ ] Workflow diagram is a semantic 4-step illustrative demo with automated flowing/glowing lines, responsive horizontal/vertical layout, no fake data, and a correct reduced-motion static state.
- [ ] Created campaigns show real campaigns (newest first), real exact lead counts via paginated `GET /api/leads`, real field counts, formatted created dates, and honest loading/unavailable/empty/error states.
- [ ] Counts for large campaigns are exact (`pagination.total`, not a capped snapshot); unavailable counts never render as `0` and disable Delete.
- [ ] Delete blocks campaigns with leads using the exact guardrail copy and no DELETE request; confirms zero-lead deletes; handles 409 with real lead count; never removes on error; seeded campaign untouched.
- [ ] Card actions work for real: direct `Open campaign` link, direct `View leads` link with working filter, real `Copy link`, real QR PNG download filename/content, no `Open form`.
- [ ] LivePill reflects real socket state; real lead events increment the matching card once; reconnect/LivePill/Refresh reconcile counts; deleted/unknown handling is safe.
- [ ] Overview `New campaign` (header, Onboarding, ShareCard) all go directly to `/dashboard/campaigns#create-campaign` with focus; `CreateCampaignModal` retired.
- [ ] Leads no-leads empty CTA goes directly to `/dashboard/campaigns#create-campaign`; LeadDrawer has direct `Open campaign` link; existing TopCampaignsCard/Sidebar routes remain direct.
- [ ] No intermediate campaign routes/redirect chains, no `/dashboard/campaigns/new`, no new `/f/:id` link on Campaigns.
- [ ] Responsive 1440 and 390 pass with no overflow; accessibility/reduced-motion/focus checks pass.
- [ ] `npm run typecheck -w @lead-capture/web` and `cd apps/web && npx eslint .` pass.
- [ ] `export const instant = false;` preserved; no backend/shared/credential changes; no new dependencies; changes uncommitted.
- [ ] Browser verification performed with screenshots/scripts outside repo; any test data left behind is reported.

---

## 9. Known Pitfalls / Notes

- **`CampaignDTO` has no `leadCount`.** Do not expect counts from `GET /api/campaigns`. Fetch each campaign count with `listLeads(..., { campaign: id, page: 1, pageSize: 1 })` and read `pagination.total`. `pageSize` min is 1, max 100. Never pass `0` to mean "count only".
- **Do not use `fetchOverviewSnapshot` for counts.** It caps at 5,000 leads and returns a snapshot, not an exact per-campaign total.
- **Create only accepts `name`.** Do not send `field_schema` or other fields; do not add a field picker or a multi-step wizard on this page. The backend trims and validates; use the returned `campaign`.
- **Duplicate names are valid.** Cards must key on `id`, not name; never block duplicates client-side.
- **Counts while loading/failed must not render `0`.** Show skeleton/`…` while loading and `Unavailable`/`—` + Retry on failure. Disable Delete whenever the count is not a confirmed number.
- **Blocked delete is not a confirm dialog.** `ConfirmDialog` always shows a confirm action; use a plain `Modal` with a single `Close` for campaigns with leads. Use exact copy `N leads are attached; campaigns with leads can't be deleted.` (singular `1 lead is attached...`).
- **Race condition:** a lead can arrive after the zero-count check. Handle `409 CAMPAIGN_HAS_LEADS`, update the count from `details.leadCount`, switch to the blocked state, and never remove the card.
- **No backend `deleteCampaign` helper exists in `api.ts` yet.** Add only the real DELETE call if you extend `api.ts`, matching existing `request`/token/`ApiError` conventions; do not change existing contracts. Keep both list/create and delete 401 handling consistent.
- **QR generation is browser-only.** Follow `ShareCard.tsx`: `QRCode.toDataURL(publicFormUrl(campaign.id), { width: 264, margin: 1, errorCorrectionLevel: "M" })`, anchor download with `qrDownloadFilename(campaign)`. Do not render a QR during SSR or hardcode origins; `publicFormUrl` uses `NEXT_PUBLIC_PUBLIC_URL` or the current origin. Don't add new dependencies.
- **Public form `/f/:id` does not exist yet.** Do not add an `Open form` action on Campaigns. `Copy link`/`Download QR` use the real helper contract for campaigns; the target page ships in Gate 4. Do not add a fake modal preview.
- **Next.js Link + hash focus.** Client-rendered pages may not focus the input after jumping to `#create-campaign`. Add an id/scroll margin and a focus effect for mount + `hashchange`; make the empty-state CTA trigger the same scroll/focus. Use `preventScroll` where needed and do not use smooth scrolling when reduced motion is requested. Never rely on a modal on Overview.
- **Retiring the modal touches three callers.** Update `OverviewView.tsx`, `Onboarding.tsx`, and `ShareCard.tsx` together; remove `modalOpen`, `handleCreated`, callback props, and imports cleanly so lint/typecheck pass. Delete `CreateCampaignModal.tsx` only after grep confirms zero remaining imports/usages.
- **Don't make the whole campaign card a link.** It contains action buttons/links; nested interactive elements are invalid and break keyboard/screen-reader use. Use explicit action controls.
- **Realtime duplicate/stale updates.** Guard against double-counting the same event/lead id, ignore unmounted updates, and reconcile via a silent refresh on reconnect. Avoid replacing the list with a skeleton on background refreshes or live events.
- **Abort/stale fetch handling.** Use `AbortController` and ignore aborted/stale errors in effects and refresh handlers; don't show an error for an intentionally cancelled request. Avoid state updates after unmount.
- **Don't overdo the diagram animation.** Use only compositor-friendly CSS on tiny elements; no rAF loop, no layout animation, no horizontal overflow from pulse tracks. Content must remain fully visible without animation. `@media (prefers-reduced-motion: reduce)` must disable the motion, not hide the diagram. Pause offscreen if practical, but readability and performance come first.
- **No analytics creep.** No KPI row, total-leads summary, charts, score/status/conversion info, campaign performance bars, search, filters, or sorting. Only card metadata (created date, leads, fields).
- **Preserve cache-components validation.** Keep `export const instant = false;` on the Campaigns page; run typecheck/build checks. Do not add `"use client"` to the route page if following the server-page/client-view Suspense pattern used by Leads.
- **Leave credentials, migrations, schema, and seed data alone.** Do not delete or modify the seeded campaign; do not commit.

---

## 10. Handoff Summary

Implement the simple two-section Campaigns page with a real name-only creation workflow, an animated glowing demo diagram, honest campaign cards with exact live counts, safe deletion, real copy/QR utilities, and direct routing from Overview/Leads. Keep the page free of analytics and remove the old Overview modal path. Verify at 1440 and 390 including reduced motion and the routing/focus matrix, run web typecheck/lint, and leave the work uncommitted.
