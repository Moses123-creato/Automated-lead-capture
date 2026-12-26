# Analytics Page — Master Build Spec

**Route:** `/dashboard/analytics`
**Audience:** Implementation agent picking up the Analytics page without prior chat context.
**Status:** Ready to implement. Read this entire document and the reference files listed in §2 before editing anything.

---

## 1. Mission

Replace the current Analytics placeholder page with a real, read-only analytics dashboard for the Lead Capture Engine.

The page must:

- Compute every number and chart from real campaigns and leads fetched through the existing admin API.
- Provide real filters: date range (`This month`, `This year`, `Last 12 months`, `All time`, `Custom`) and campaign (`All campaigns` or one campaign).
- Provide a live refresh badge powered by the existing Socket.IO realtime layer.
- Render a KPI row, a Leads-over-time hero chart, campaign performance, campaign creation trend, score distribution, status pipeline + conversion, profile breakdowns, and arrival patterns.
- Match the existing dark-glass design system, UI primitives, responsive behavior, loading/empty/error states, and accessibility rules.
- Be honest about data the backend does not support (unscored leads, conversion, status changes).
- **Not** add a fake export button, fake metrics, mock data, a new backend endpoint, or any backend contract/schema changes.

---

## 2. Reference Files The Agent Must Read

Read these in order before coding. Do not rely on this spec alone for component APIs or styling.

### 2.1 Authoritative product, design, and guardrail documents

1. **`design-master-spec.md`**
   - Product/API/design authority. Pay special attention to:
     - Brief §6.9 for Analytics scope.
     - §12 Analytics line (~606): exact filters, KPI row, charts, read-only scope.
     - §13 High-volume rule (~560): capped snapshot and info banner `Showing overview for the most recent 5,000 leads.`
     - §14 Guardrails (~630+): A1–A8, especially A1 scoring, A2 status/conversion, A3 real data, A4 no backend changes/cap, A5 auth, A6 dark only, A7 existing deps, A8 no commits.
     - Chart rules: Recharts ResponsiveContainer height, GlassTooltip, muted axes, reduced motion, empty/loading/single-point handling, chart accessibility.
2. **`DESIGN_SYSTEM.md`**
   - Tokens, glass surfaces, typography, motion, elevations, z-index, focus, UI primitives, chart usage, shell rules, states, accessibility, responsive rules, recipes, governance.
   - Never invent alternative tokens/classes when an existing primitive or class fits.

### 2.2 Data, API, and aggregation logic

3. **`apps/web/src/lib/api.ts`**
   - DTOs: `CampaignDTO`, `LeadDTO`, `LeadListResponse`, `LeadQueryParams`, `LeadScore`, `FieldDefinition`, `OverviewSnapshot`.
   - Constants/helpers: `API_URL`, `OVERVIEW_LEAD_LIMIT = 5000`, `OVERVIEW_PAGE_SIZE = 100`, `listCampaigns`, `listLeads`, `fetchOverviewSnapshot`.
   - `fetchOverviewSnapshot(token, signal?)` already fetches campaigns plus every lead page (100/page, max 50 pages, first 5000) and returns `{ campaigns, leads, truncated }`. Reuse it unless a clearly documented need requires an analytics-specific wrapper with the same cap.
4. **`apps/web/src/lib/overview.ts`**
   - `SCORE_ORDER`, `SCORE_LABELS`, `STATUS_ORDER`, `STATUS_LABELS`, `FlowPoint`, `FlowWindow`, `HourlyPoint`, `ScoreSlice`, `StatusRow`, `TopCampaign`, `OverviewData`.
   - `startOfLocalDay`, `addLocalDays`, `buildOverview`, `isSameLead`, `mergeLeadLists`.
   - Reuse local-calendar helpers and existing score/status conventions; do not invent conflicting labels or colors.
5. **`apps/web/src/lib/leads.ts`**
   - URL query parsing/serialization patterns (`parseLeadsQuery`, `serializeLeadsQuery`, `leadsQueryKey`, date validation/normalization, UUID validation). Mirror this approach for Analytics query params.
6. **`apps/web/src/lib/realtime.ts`**
   - `useRealtime`, `useLeadStream`, `RealtimeStatus`, reconnect behavior. Reuse; do not create another socket.
7. **`apps/web/src/lib/format.ts`**
   - `formatNumber`, `formatCompact`, `formatPercent`, `formatDayLabel`, `formatLongDate`, `formatDateTime`, `formatToday`, `formatRelativeTime`, `formatDateOnly`, `getLeadName`, `getLeadEmail`, `getLeadProgram`, `titleCaseStatus`, etc.
8. **`apps/web/src/lib/auth.ts`**
   - `lce.token`, `getToken`, `clearToken`. Follow existing 401 -> clear token + redirect `/login` behavior.

### 2.3 Existing page and component patterns to copy

9. **`apps/web/src/components/leads/LeadsView.tsx`**
   - Best current reference for URL-driven client pages, abortable fetches, stale-request safety, error banners, 401 handling, live socket merging, Refresh button, LivePill, empty states, page header composition, responsive behavior.
10. **`apps/web/src/components/overview/OverviewView.tsx`** and the Overview cards that use existing charts:
    - `components/overview/LeadFlowCard.tsx`, `ScoreMixCard.tsx`, `PipelineCard.tsx`, `TopCampaignsCard.tsx`, `KpiGrid.tsx`, `LiveFeedCard.tsx`.
    - Shows how existing chart components are fed, styled, and embedded in `ChartCard`s.
11. **`apps/web/src/components/export/ExportView.tsx`**
    - Recent example of a real dashboard page inside the current design system with loading/error/empty states and live count behavior.
12. **`apps/web/src/app/dashboard/leads/page.tsx`**, **`apps/web/src/app/dashboard/leads/loading.tsx`**, **`apps/web/src/app/dashboard/export/page.tsx`**, **`apps/web/src/app/dashboard/export/loading.tsx`**
    - Route conventions: server page wrapping a client view in `Suspense`, `export const instant = false`, and route-level loading skeleton.
13. **`apps/web/src/app/dashboard/analytics/page.tsx`**
    - Current placeholder to replace. Preserve `export const instant = false;` in the new client-rendered page.
14. **`apps/web/src/components/loading/LeadsSkeleton.tsx`**, **`OverviewSkeleton.tsx`**, **`ExportSkeleton.tsx`**
    - Skeleton structure and class conventions.
15. **`apps/web/src/app/globals.css`**
    - Design tokens and existing utility/component classes. Add minimal Analytics-specific CSS only when Tailwind utilities are not enough.
16. **`apps/web/package.json`**
    - Confirms available dependencies: Next 16.5.3, React 19.3.1, Recharts 3.11.3, lucide-react, socket.io-client, tailwind-merge, etc. **Do not add dependencies.**

### 2.4 Charts and UI primitives (read exact prop types before use)

17. **`apps/web/src/components/ui/ChartCard.tsx`**
    - `ChartCard`, `ChartHeading`, `EmptyChart`, `GlassTooltip` and their prop types.
18. **`apps/web/src/components/charts/index.ts`** and all chart files:
    - `LeadFlowChart.tsx`, `ScoreDonutChart.tsx`, `PipelineBars.tsx`, `CampaignRankBar.tsx`, `ProfileBreakdownBars.tsx`, `CampaignsCreatedChart.tsx`, `ArrivalPatternChart.tsx`, `ActivityRibbon.tsx`, `ActivityRibbonCard.tsx`.
    - Reuse existing charts where shapes fit; adapt in the Analytics layer. Avoid breaking existing Overview behavior.
19. **`apps/web/src/components/ui/SegmentedControl.tsx`**, **`StatCard.tsx`**, **`PageHeader.tsx`**, **`FormFields.tsx`**, **`Glass.tsx`**, **`EmptyState.tsx`**, **`Button.tsx`**, **`Badge.tsx`**, **`Badges.tsx`**, **`Skeleton.tsx`**, **`Toast.tsx`**, **`index.ts`**.
    - Note import locations: `Badge` from `@/components/ui/Badge`; `LivePill` / `ScoreBadge` / `StatusPill` from `@/components/ui/Badges`. A previous build failed by importing `Badge` from `Badges`.
20. **`apps/web/src/components/layout/Sidebar.tsx`**, **`Topbar.tsx`**, **`DashboardShell.tsx`**, **`MobileDrawer.tsx`**
    - Analytics nav route already exists in the sidebar/topbar; no navigation changes should be required.
21. **`apps/api/src/routes/leads.ts`**, **`apps/api/src/routes/campaigns.ts`**, **`packages/shared/src/index.ts`**
    - **Read-only contract reference.** Confirms data shapes, query limits, ordering, and that no analytics endpoint exists. Do not modify these files.

### 2.5 Background / non-authoritative

- `product brief.md` contains broader product context if needed, but `design-master-spec.md` and `DESIGN_SYSTEM.md` win.
- Ignore `node_modules/`, `.next/`, `glassmorphism-reference/`, and `modern_ui_design_system_repos (1).txt` for implementation decisions.

---

## 3. Hard Guardrails (Must Not Violate)

From `design-master-spec.md` §14:

- **A1 — Scoring is not implemented.** Leads may have `score: null`. Never fabricate `hot` / `warm` / `cold`. Always represent null as **Unscored** in the donut/legend and counts. Hot lead share is honestly calculated from real `score === "hot"` leads only; current seeded data should produce `0%` (if total > 0) and a sublabel showing `0 hot leads`.
- **A2 — Status is read-only.** Leads default to `status: "new"` and there is no PATCH/update lead API. Never show editable status controls. Conversion rate is `converted / total` from real stored statuses (case-insensitive/trimmed compare). Current data should produce `0%` (if total > 0), not a fake conversion metric. Show honest helper copy such as “Tracks leads with status Converted.”
- **A3 — Real data only.** No mocks, random numbers, placeholder series, invented campaigns, or fake live events. Any test data must be submitted through the real public submission endpoint and clearly treated as seeded test data. Existing dev DB has one campaign and 10 seeded leads.
- **A4 — No backend contract/schema changes without approval.** Do not add `/api/analytics`, change lead/campaign routes, alter pagination limits, or modify shared schemas. Use existing `GET /api/campaigns` and paginated `GET /api/leads` via `fetchOverviewSnapshot`; aggregate client-side with pure functions. Respect `pageSize <= 100` and the 5,000-lead snapshot cap. If more than 5,000 leads exist, compute from the capped newest 5,000 and show the info banner with the exact copy: `Showing overview for the most recent 5,000 leads.`
- **A5 — Auth.** Admin JWT is stored in `localStorage` under `lce.token`; attach Bearer via existing API helpers; on 401 clear token and redirect to `/login`.
- **A6 — Dark mode only.** Match existing design tokens and glass surfaces; no light theme.
- **A7 — Dependencies.** `recharts`, `lucide-react`, `socket.io-client`, etc. are already installed. Do not add packages.
- **A8 — Do not commit.** Leave changes uncommitted.

Additional hard rules:

- Read-only page: **no export action**, no scan/pageview/device/funnel/revenue/ROI metrics. Campaign leads, campaign metadata, and form profile fields only.
- Lucide icons only for UI chrome. Charts use existing chart components/Recharts patterns and design tokens.
- Primary buttons remain pure white flat background with black text (existing system-wide rule). Use shared primitives, not one-off button styles.
- No dead controls. Every visible button/segmented option/select/date input must work against real state/URL.
- Preserve `export const instant = false;` on client-rendered dashboard pages to satisfy Next.js Cache Components validation.

---

## 4. Current Repo Facts

- Working directory: `/home/moses/projects/lead-capture-engineV0`.
- Git repo has uncommitted work only; do not commit.
- Dev servers are normally running from repo root (`npm run dev`):
  - Web: `http://localhost:3001` bound to `127.0.0.1` (`next dev -H localhost -p 3001`)
  - API: `http://localhost:4000` bound to `127.0.0.1`
  - Dev log: `/tmp/opencode/lce-dev.log`
- Admin credentials are in `.env` / DB: `adeyemoses089@gmail.com` / `12345678`.
- Current dev DB:
  - 1 campaign: **Open Day — Lagos 2026**, id `aa643d77-3249-474d-bba9-898f9ce2ea07`
  - Exactly 10 seeded leads, all `score: null`, `status: "new"`, created in December 2026 (today is 2026-12-25 in the dev environment).
  - Therefore expected honest numbers with default filters: total leads 10, unscored 10, hot share 0%, conversion 0%, status new 10, avg leads per campaign 10, campaigns created total 1.
- Existing API routes:
  - `POST /api/auth/login`, `GET /api/auth/me`
  - CRUD `/api/campaigns` (admin)
  - `GET /api/leads` (admin, paginated, max `pageSize=100`, filters `campaign`, `status`, `score`, `from`, `to`, `search`)
  - `GET /api/leads/export` (admin, ExcelJS)
  - Public campaign form + submission routes
  - No analytics endpoint.
- Existing dashboard Sidebar already contains:
  - Overview `/dashboard`
  - Leads `/dashboard/leads`
  - Campaigns `/dashboard/campaigns`
  - Analytics `/dashboard/analytics`
  - QR Codes `/dashboard/qr`
  - Export `/dashboard/export`
- Topbar already labels `/dashboard/analytics` as “Analytics”.
- Existing chart components export interfaces (verify exact files for full prop docs):
  - `LeadFlowChart`: `points: FlowPoint[]`, `tickInterval`, `ariaLabel`, `reducedMotion`, `className?`
  - `ScoreDonutChart`: `slices: ScoreSlice[]`, `total`, `ariaLabel`, `reducedMotion`, `className?`; exports `SCORE_COLORS`
  - `PipelineBars`: `rows: StatusRow[]`, `hrefForRow?`, `colors?`, `className?`; exports `STATUS_COLORS`
  - `CampaignRankBar`: `rows: TopCampaign[]`, `ariaLabel`, `reducedMotion`, `onSelect?`, `className?`
  - `ProfileBreakdownBars`: `items: ProfileBreakdownItem[]`, `total`, `maxItems?`, `emptyLabel?`, `className?`
  - `CampaignsCreatedChart`: `points: TimeSeriesPoint[]`, `ariaLabel`, `reducedMotion`, `unit?`, `height?`, `className?`
  - `ArrivalPatternChart`: `points: TimeSeriesPoint[]`, `ariaLabel`, `reducedMotion`, `height?`, `interval?`, `className?`
  - `ActivityRibbon`: configurable interactive activity graph; `ActivityRibbonCard`: `hourly: HourlyPoint[]`, `hourlyTotal`, `busiestHour`, `totalLeads`, `className?`
- `ChartCard` props include `eyebrow`, `title`, `titleId?`, `right?`, `variant?`, `padding?`, `bodyClassName?`, children. `EmptyChart` takes `icon`, `title`, `description`, optional children. `StatCard` takes `label`, `value`, `icon`, `chip?`, `sub?`, `href?`, `ariaLabel?`, `delay?`, `className?`.

---

## 5. Data & Aggregation Architecture

### 5.1 Fetching

- Use `getToken()`; if missing, clear token and `router.replace("/login")`.
- Call `fetchOverviewSnapshot(token, controller.signal)` (or an equivalent wrapper that returns `{ campaigns, leads, truncated }` with the same 5000 cap and 100/page pagination).
- Pass an `AbortController` signal; ignore aborted requests; prevent stale responses overwriting newer state.
- On `ApiError` with status 401: clear token and redirect.
- On other errors: show a visible error banner/card with Retry; preserve existing data if a refresh fails.
- Do not use backend `from`/`to` filtering for the snapshot unless you also handle pagination + cap + truncation correctly. Simpler and consistent with Overview: fetch the capped newest snapshot, then filter client-side for Analytics; campaign filtering also happens client-side from the snapshot.

### 5.2 Live updates

- `useRealtime()` supplies `status` (`live`/`reconnecting`/`offline`), `reconnectCount`, and `reconnect`; render `<LivePill status={status} onClick={handleLivePillClick} />`.
- `useLeadStream(listener)` receives new `LeadDTO` events.
- On each new lead:
  - Merge with existing snapshot newest-first, dedupe by `id` and `clientUuid` (reuse/adapt `mergeLeadLists`/`isSameLead` semantics).
  - Keep at most the newest 5,000 leads.
  - Recompute all Client-side analytics from the merged snapshot so KPIs and charts update immediately when the lead matches active campaign/date logic.
- On reconnect count change, refresh the snapshot (and preserve loading/error semantics so the page does not flash to skeleton unnecessarily on background refresh).
- LivePill click: call `reconnect()` and trigger a refresh.
- `truncated` remains true when the server reports >5000 leads; show the exact info banner.

### 5.3 Pure aggregation module

Create **`apps/web/src/lib/analytics.ts`** (pure TypeScript, no React/Next imports) so calculations are testable and deterministic. Suggested exports:

- Types:
  - `AnalyticsRangeKey = "month" | "year" | "last12" | "all" | "custom"`
  - `AnalyticsGranularity = "monthly" | "yearly" | "daily"`
  - `AnalyticsQuery = { range: AnalyticsRangeKey; from: string; to: string; campaign: string; granularity: AnalyticsGranularity }`
  - Breakdown/chart result types as needed.
- Query helpers (mirror `lib/leads.ts`):
  - `parseAnalyticsQuery(searchParams)` — validate range enum, `from`/`to` as `YYYY-MM-DD`, campaign UUID, granularity enum; invalid values fall back to defaults and omit empty values.
  - `serializeAnalyticsQuery(query)` — omit default values to keep URLs clean.
  - `analyticsQueryKey(query)`.
  - `hasActiveAnalyticsFilters(query)` — campaign/date filters differ from defaults (granularity does not count as a filter).
- Date helpers:
  - `resolveRange(query, now)` -> `{ start: Date | null; end: Date | null }` with inclusive-start/exclusive-end local-time bounds.
  - Use local-calendar helpers from `overview.ts` (`startOfLocalDay`, `addLocalDays`) and compare timestamps via `new Date(lead.createdAt).getTime()`.
- Pure computations:
  - `matchesAnalyticsCampaign(lead, campaignId)`.
  - `filterLeadsByRange(leads, start, end)`.
  - `computeAnalyticsKpis(campaigns, leads, query, now)`.
  - `buildLeadFlowSeries(leads, granularity, now)` for the fixed-window hero chart (takes already campaign-filtered leads).
  - `buildCampaignPerformance(leads, campaigns)` -> TopCampaign-like rows for active date range + campaign scope.
  - `buildCampaignCreationSeries(campaigns, query, now)`.
  - `buildScoreSlices(leads)` using `SCORE_ORDER`/`SCORE_LABELS` (include unscored).
  - `buildStatusRows(leads)` using `STATUS_ORDER` plus any unexpected real statuses found (do not silently drop them).
  - `buildProfileBreakdowns(leads)` for countries, courses, program, education level.
  - `buildArrivalPattern(leads)` for weekday and hour in local time.

Normalize strings for grouping:
- Trim whitespace; ignore empty strings/null/undefined.
- Group profile values case-insensitively while displaying the first/clean label (prefer schema option casing for selects); counts are based on leads with non-empty values for that dimension.
- Sort count desc, then label asc (deterministic tie-break).
- No fabricated values; missing data stays missing and empty dimensions are hidden/empty-stated.

---

## 6. Filters, URL Contract, and Date Semantics

### 6.1 URL parameters

Use `useSearchParams` + `useRouter`/`usePathname` with `router.replace(..., { scroll: false })`, wrapped in `<Suspense>` on the route page. Deep links and browser navigation must work.

| Param | Values | Default | Notes |
|---|---|---|---|
| `range` | `month`, `year`, `last12`, `all`, `custom` | `all` | Omit when default. |
| `from` | `YYYY-MM-DD` | `""` | Used only when `range=custom`. Validate real calendar date. |
| `to` | `YYYY-MM-DD` | `""` | Used only when `range=custom`. Inclusive day. |
| `campaign` | campaign UUID or `all` | all (omit) | Validate UUID; invalid falls back to all. |
| `granularity` | `monthly`, `yearly`, `daily` | `monthly` | Hero chart view; omit default from URL. |

- Changing any filter resets no pagination (none exists). Filter changes update URL; keep custom `from`/`to` when switching away? Simplest deterministic rule: preserve other params, and if switching away from `custom`, clear `from`/`to` so stale dates do not reappear unexpectedly. If switching to `custom`, start with empty dates and show the custom hint below.
- Invalid URL values must never crash; normalize to defaults.
- Clear filters restores defaults (`range=all`, `campaign` omitted, `granularity=monthly`, `from`/`to` cleared) and updates URL.
- Filter bar should show an active-filter count and a subtle updating indicator while a refetch is in progress.

### 6.2 Date range semantics

All boundaries are local calendar days in the viewer/browser timezone, matching Overview’s local-day behavior. Final analysis decision:

- `month` (**This month**): from local start of the 1st of the current month to local start of the 1st of next month.
- `year` (**This year**): from local Jan 1 00:00 of current year to local Jan 1 of next year.
- `last12` (**Last 12 months**): from local start of the month 11 months before the current month (so 12 calendar months including the current partial month) to local start of next month.
- `all` (**All time**): no bounds.
- `custom` (**Custom**): from local 00:00 of `from` to local 00:00 of the day after `to`.
  - Requires both `from` and `to` as valid dates and `from <= to`.
  - While either date is missing/invalid or `from > to`, the page shows an inline validation/hint (e.g. “Choose a start and end date” / “Start date must be on or before end date”) and treats the effective lead/campaign range as **All time** (so the page remains usable and never crashes or shows fake data). In this temporary state, the range control stays on Custom and does not silently rewrite the URL.
- A lead/campaign matches a range if `start <= createdAt timestamp < end` (no bound if null).
- Do not mutate backend data; do not send range filters to the server just for analytics.

### 6.3 Filter bar UI

Build `components/analytics/AnalyticsFilters.tsx` with existing primitives (`GlassCard`/`GlassPanel`, `SegmentedControl` or accessible pill buttons, `Select`, `Input`, `Button`):

- Date range control with five options: `This month`, `This year`, `Last 12 months`, `All time`, `Custom`.
- When `Custom` is selected, reveal accessible `From` and `To` `type="date"` inputs with labels, plus the validation/hint copy above.
- Campaign select:
  - Option `All campaigns` (value `all`).
  - One option per campaign from real `campaigns` (newest-first as returned by API).
  - Show a disabled/loading state only if campaigns are still loading; do not show fake campaign names.
- Active filter count (date range if not `all`, campaign if selected) and a subtle “Updating…” indicator while requests are pending.
- `Clear filters` button visible only when filters are active, disabled while loading/updating; calls URL reset.
- Responsive wrapping on mobile (no horizontal overflow at 390px).
- Label every control for accessibility; keep touch targets ≥ existing design system standards.

### 6.4 Page-level loading, error, empty, unauthorized states

- **Loading:** route `loading.tsx` + client initial loading render `AnalyticsSkeleton` approximating header, filter bar, KPI grid, and chart grid. On background refresh with existing data, keep existing data and show updating indicator rather than replacing with skeleton (or use a minimal overlay/skeleton only where appropriate).
- **No campaigns at all (`campaigns.length === 0`):** show page header + filter bar (or disabled filter controls) and an EmptyState using existing primitives/icon: “No campaigns yet”, copy explaining analytics appears after creating a campaign and capturing leads, with a real link to `/dashboard` (Overview) where campaign creation lives. Do not render fake charts.
- **Filters produce zero leads while campaigns exist:** keep page structure; show KPI values honestly (`0` or `—` for undefined ratios), per-card chart empty states (`EmptyChart`), and an accessible empty notice with Clear filters when filters are active. Custom-range validation message appears when applicable.
- **Snapshot truncated (`truncated === true`):** show an info banner above/near the KPI grid with exact copy `Showing overview for the most recent 5,000 leads.` Use a real info icon and accessible role/status.
- **Fetch error with no data:** error card with message + Try again button. Fetch error after data loaded: error banner with Retry while keeping stale data visible if appropriate.
- **401 anywhere:** `clearToken(); router.replace("/login")`.
- **Refresh action:** PageHeader includes a real Refresh button (glass variant) that re-fetches campaigns + leads and resets error state.
- **PageHeader:**
  - overline `ANALYTICS`
  - title `Analytics`
  - subtitle explaining read-only trends from captured leads and campaigns
  - meta: `<LivePill status={status} onClick={handleLivePillClick} />`
  - actions: Refresh network button (real). Do not add an export button or dead links. Optional `View leads` link to `/dashboard/leads` is allowed only if it uses `buttonVariants` and works, but keep the header focused.

---

## 7. Analytics Content Specification

All metrics below use the **active lead scope**:
- Campaign scope: all leads or only leads whose `campaignId === query.campaign`.
- Date range scope: leads created within the resolved page range (except the explicitly documented KPI and hero exceptions).

### 7.1 KPI row

Render in a responsive grid using `StatCard` (or a small wrapper using `StatCard`), with lucide icons and consistent `chip` tones from the design system. Use real formatted values via `formatNumber` / `formatPercent`.

1. **Total leads** — number of leads in active scope + page date range. Sub: active scope label (e.g. “All campaigns · Last 12 months” or campaign name).
2. **Leads this month** — leads in the active campaign scope created in the current local calendar month, **independent of the page date range** (label makes clear it is the current calendar month). Sub: current month label (use existing date formatting), honest if 0.
3. **Leads this year** — leads in the active campaign scope created in the current local calendar year, **independent of the page date range**. Sub: current year.
4. **Campaigns created** — value = number of campaigns in scope (all campaigns, or 1 when a campaign filter is selected); sub = `X in selected range` counting campaigns whose `createdAt` falls inside the page date range. If range is all time, sub can be `X total` or `X in range` honestly; keep consistent and readable.
5. **Avg leads per campaign** — active-range lead count divided by campaigns in scope. If campaigns in scope is 0, show `—`; otherwise show one decimal when needed (e.g. `10`, `3.5`). Sub: `per campaign in scope`.
6. **Hot lead share** — `hotLeads / totalLeads * 100`; if totalLeads is 0 show `—`; otherwise use `formatPercent` (current data: `0%`). Sub: `X hot lead(s)` (current: `0 hot leads`). Never invent hot scores.
7. **Conversion rate** — `convertedLeads / totalLeads * 100`; if totalLeads is 0 show `—`; otherwise `formatPercent` (current data: `0%`). Sub: `X converted` or honest helper “Tracks status Converted” when 0. Never imply a conversion if no converted status exists.

Notes:
- If space is tight, these can be two rows of cards or a responsive auto-fit grid; all 7 must be visible on desktop and stack cleanly on mobile.
- Every metric must be derived only from real `campaigns` and `leads` arrays.

### 7.2 Leads over time — hero chart

- Full-width `ChartCard` near the top of content (after KPIs or before them per visual hierarchy; hero should be prominent).
- Header eyebrow e.g. `LEAD TREND`, title `Leads over time`, right-side `SegmentedControl` with values:
  - `monthly` → `Monthly`
  - `yearly` → `Yearly`
  - `daily` → `Daily`
  - `ariaLabel` e.g. `Lead trend grouping`.
- **Fixed windows (literal brief requirement):**
  - **Monthly — last 12 months:** 12 month buckets ending with the current local month (from start of month 11 months ago through start of next month). Labels e.g. short month + 2-digit/4-digit year as fits existing chart conventions; zero-fill empty months.
  - **Yearly — all years:** every calendar year from the earliest lead year in campaign scope through the latest/current year; zero-fill gaps. If no leads in campaign scope, show EmptyChart instead of an empty/flat chart.
  - **Daily — last 30 days:** 30 local calendar day buckets ending today (inclusive), zero-filled; labels compact e.g. `Dec 25` / existing `formatDayLabel` convention; keep tick interval readable (don’t crowd all 30 labels).
- **Filter interaction decision:** this hero card has its own fixed-window toggle as specified by the brief. It **respects the active campaign filter** (both lead scope and campaigns) but **does not get clipped by the page-level date-range filter**; label the card/window clearly (e.g. subtitle/helper “Last 12 months”, “All years”, or “Last 30 days — independent of date range” if needed to avoid ambiguity). All other cards/tables use the page date-range filter. Do not silently change this behavior; document it in the card if space allows.
- Implementation:
  - Feed existing `LeadFlowChart` if `FlowPoint` can represent labels/values cleanly; otherwise create a dedicated Analytics line/area chart component under `components/charts/` following `DESIGN_SYSTEM.md`/existing Recharts conventions (ResponsiveContainer fixed height ~280–300px, `GlassTooltip`, muted axes, responsive, accessible `role="img"` + aria-label summary, reduced-motion behavior, single-point handling).
  - Existing `ActivityRibbon`/`LeadFlowChart` interactions may be reused only if they do not break the required window semantics. Do not alter shared chart behavior in a way that regresses Overview.
- Empty/no-leads state: `EmptyChart` with a real icon and honest description (`No leads captured yet` / `No leads in this campaign`).
- Accessibility: chart container has meaningful `ariaLabel` including total/trend summary; segmented control has keyboard support and `aria-pressed`/selected state per shared primitive.

### 7.3 Campaign performance + Campaigns created over time

Two cards (can be side-by-side on wide screens, stacked on narrow):

**A. Campaign performance (ranked bars)**
- Title e.g. `Campaign performance`, eyebrow `CAMPAIGNS`.
- Compute lead counts per campaign for the active **campaign + date range** scope (if campaign filter is one campaign, the chart shows that one real row with its count; if all campaigns, all campaigns with leads in range, descending count; include campaigns with 0 leads in range only if useful/consistent with `CampaignRankBar` conventions — at minimum real rows, no fabricated entries).
- Use existing `CampaignRankBar` with adapted `TopCampaign`-shaped rows if compatible; else follow existing ranked-bar pattern. Labels must be real campaign names and counts.
- `onSelect` (if supported by the chart) should set the page campaign filter to the selected campaign via URL update (real behavior); if a row is already the active campaign, selecting can keep it selected or toggle clear only if clear is obvious/accessible. Do not add dead click handlers.
- Empty state if no campaigns/leads in range: `EmptyChart`.

**B. Campaigns created over time**
- Title e.g. `Campaigns created`, eyebrow `CAMPAIGNS`.
- Compute campaign counts by `createdAt` for campaigns in scope and within the active page date range. Choose deterministic bucketing based on the resolved range:
  - ≤ 31 days (This month/custom short range): daily buckets.
  - ≤ 366 days or Last 12 months/This year: monthly buckets.
  - All time or longer: yearly buckets (or monthly if short history; state rule in code comment and keep deterministic).
- Zero-fill buckets across the selected range; label axis readable (tick intervals). Use `CampaignsCreatedChart` with `TimeSeriesPoint[]` (`{label, value}`), `ariaLabel`, `reducedMotion`, `unit` e.g. `campaigns`, explicit height.
- Respect campaign filter scope (if one campaign selected, the single real campaign creation is shown if in range; don’t invent).
- Empty state when campaigns in scope/range are 0: `EmptyChart` (“No campaigns created in this range”).
- If selected range is `all`, show all years/months represented by real campaign `createdAt` values (or yearly buckets from earliest year to current year; zero-fill gaps). Be honest and consistent with the chart’s tooltip.

### 7.4 Score distribution donut

- Title e.g. `Score distribution`, eyebrow `SCORES`.
- Use `ScoreDonutChart` with slices from `SCORE_ORDER` (`hot`, `warm`, `cold`, `unscored`) and labels from `SCORE_LABELS`; colors from `SCORE_COLORS`; total = leads in active campaign + date range.
- Compute counts from real `lead.score`; `null`/unknown values count as **Unscored** (never as hot/warm/cold).
- Show center total, legend rows with label + count + share (use real counts; zero-share rows still shown for honesty if total > 0, or at least all four categories labeled).
- Current seeded data: 10 unscored, 0 hot/warm/cold → donut visually 100% unscored with legend reflecting 0 hot, 0 warm, 0 cold, 10 unscored.
- If total is 0: `EmptyChart` (“No scored leads in this range” / “No leads in this range”). Do not divide by zero.
- Accessible `ariaLabel` summarizing counts; reduced-motion respected via shared component props.

### 7.5 Status pipeline + conversion

- Title e.g. `Status pipeline`, eyebrow `PIPELINE`.
- Use `PipelineBars` with `rows: StatusRow[]` in `STATUS_ORDER` order (`new`, `contacted`, `qualified`, `converted`, `archived` — read exact order from `overview.ts`) plus any unexpected real statuses found in data, preserving honest counts. Colors from `STATUS_COLORS` / existing component defaults.
- Each row shows real count; percentage/share if component supports/conventions; no fake pipeline stages. Do not include statuses with invented counts.
- Provide `hrefForRow` linking to `/dashboard/leads?status=<key>` (existing leads route supports `status` filter) using existing `PipelineBars` default or explicit same behavior.
- Conversion summary alongside or below pipeline:
  - `converted / total * 100` for active campaign + date range; total 0 => `—`; otherwise `formatPercent` (current data `0%`).
  - Label clearly e.g. `Conversion rate (status = Converted)` and subtext `X of Y leads converted`.
  - Do not imply status editing; no status buttons/dropdowns.
- Empty state when total 0: `EmptyChart` with honest copy.
- All values derived only from real `lead.status` (normalize lowercase/trim for matching; display label via `titleCaseStatus`/existing labels).

### 7.6 Lead profile breakdowns

Requirement: **top countries, top courses, program split, level of education split; hide empties.**

- Derive from real `lead.data` fields used by the form schema:
  - Country: `data.country`
  - Course: `data.courseOfStudy`
  - Program: `data.program`
  - Level of education: `data.levelOfEducation`
  - (Do not assume fields exist for custom campaigns; inspect actual `data` keys and gracefully skip missing/empty values. Do not invent data for other fields beyond these requirement dimensions.)
- Respect active campaign + date range scope.
- Use `ProfileBreakdownBars` with `ProfileBreakdownItem[]` (`label`, `value`, optional `share`, `key`, `color`, `href`) and `total`.
  - `total` = number of leads with a non-empty value for that dimension (so shares sum to 100% for that dimension; if 0, no card).
  - Countries / courses: sort count desc, label asc; show top 6 (or existing component default if clearly appropriate) and aggregate remaining real categories into an `Other` row with summed count/share rather than dropping them silently. Be careful `ProfileBreakdownBars` `maxItems` behavior: if it truncates, either pre-aggregate into top items + Other and pass matching `maxItems`, or read its implementation and ensure no data is silently hidden without an Other row.
  - Program / level of education: show all non-empty real categories sorted count desc (or form option order if clearly defined; keep deterministic).
  - Labels trimmed; case-insensitive grouping with a consistent display label; ignore empty strings/whitespace; no “Unknown” unless a real non-empty value counts as such? Prefer omit empty values (hide empties), do not fabricate “Unknown” counts.
- **Hide empties:** if a dimension has zero non-empty values in scope, do not render that breakdown card at all. If all four dimensions are empty, render a single `ChartCard`/EmptyState: “No profile data yet” with honest explanation (“Profile breakdowns appear when leads include country, course, program or education fields.”). Do not render four empty cards.
- Optional drilldown `href` for breakdown rows: could link to `/dashboard/leads?search=<value>`; if implemented, must be real and tested; otherwise omit `href` to avoid dead links. Keep row interactive only if real navigation works.
- Chart/card accessibility: visible labels + values, readable on mobile, no horizontal overflow.

### 7.7 Arrival pattern by weekday / hour

- Title e.g. `Arrival pattern`, eyebrow `WHEN LEADS ARRIVE` (or two cards, e.g. `Arrivals by weekday` + `Hourly activity`).
- Derive from `lead.createdAt` in the viewer’s local timezone (consistent with Overview’s local-day charts).
- Respect active campaign + date range scope.
- **Weekday:** 7 buckets Monday→Sunday (local `Date.getDay()` mapped to Monday-first). Use `ArrivalPatternChart` with `TimeSeriesPoint[]` (`label`: `Mon`…`Sun`, `value`: count) or equivalent; zero-fill weekdays; show counts/total in tooltip; accessible `ariaLabel`. If total 0, empty state.
- **Hour of day:** 24 buckets 0–23 local hour. Reuse existing `ActivityRibbonCard`/`ActivityRibbon` if compatible with computed `hourly: HourlyPoint[]`, `hourlyTotal`, `busiestHour`, `totalLeads` (inspect `HourlyPoint` in `overview.ts` and existing card usage in Overview; do not guess the shape). Otherwise create a small Analytics hourly chart following existing chart/ChartCard conventions. Show busiest hour honestly (if multiple hours tie for max, pick deterministic earliest hour; if total 0 show empty state). No fabricated values.
- Could be one card with weekday bars + hourly ribbon/bar sections or two cards in a responsive grid. Keep section headings explicit.
- Empty state when total 0: `EmptyChart` (“No arrivals in this range”).

---

## 8. Page Structure & Design Requirements

Suggested desktop layout (all within existing `DashboardShell` main content spacing; use `GlassCard`/`ChartCard`/`GlassPanel` and existing grid/gap tokens):

1. `PageHeader` (overline, title, subtitle, LivePill meta, Refresh action).
2. Truncation info banner when applicable.
3. `AnalyticsFilters` card.
4. KPI grid (7 real `StatCard`s; responsive columns).
5. Hero `Leads over time` `ChartCard` full width with segmented control.
6. Two-column chart grid:
   - Campaign performance ranked bars + Campaigns created over time (may be a 2-col row or one wide + one narrow depending on existing chart conventions; ensure no cramped labels on desktop).
   - Score distribution donut + Status pipeline + conversion.
   - Profile breakdowns grid (4 cards, hidden if empty; responsive 2-col/4-col).
   - Arrival pattern weekday + hourly card(s).
7. Error/empty/loading states as described.

Design rules:

- Use existing design tokens/variables only; dark glass cards, subtle borders, cyan accent, Montserrat font setup, existing radii/shadows/motion. No new color palette.
- White flat primary buttons only; chart filters/segmented controls follow `SegmentedControl` styling.
- Typography hierarchy consistent with Leads/Overview/Export pages (`PageHeader`, `card-title`, `eyebrow`, muted text).
- Icons from `lucide-react` only (e.g. `ChartNoAxesCombined`, `Users`, `Megaphone`, `Flame`/`Target`/`TrendingUp`/`Percent`/`Globe2`/`GraduationCap`/`Clock3`/`CalendarDays`, etc. — choose meaningful existing lucide exports).
- Motion subtle; respect `useReducedMotion`/prefers-reduced-motion and existing chart prop `reducedMotion`; no layout-shifting animations.
- Responsive:
  - Desktop 1440px: balanced grid, no overflow, readable charts.
  - Tablet/mobile down to ~390px: filters wrap; KPI grid stacks/2-col as appropriate; charts stack; chart tick labels don’t overlap badly; no horizontal body scroll (tables don’t exist here; SVG/charts must fit container).
- Accessibility:
  - Proper landmarks/headings hierarchy (page h1 via PageHeader, card h2 via ChartCard/heading, labels for form controls).
  - Charts have accessible role/label or visible summary; interactive controls keyboard-operable with visible focus ring; color not sole carrier of information (legend labels + counts).
  - `aria-live`/status for updating/truncation/errors as appropriate; error text associated with controls.
- No page transition that hides content; keep consistent `animate-rise`/existing card motion patterns if used elsewhere.

### 8.1 Files to create / modify

Create:

- `apps/web/src/lib/analytics.ts` — pure query/date/aggregation functions + types.
- `apps/web/src/components/analytics/AnalyticsFilters.tsx`
- `apps/web/src/components/analytics/AnalyticsView.tsx`
- Additional small components under `apps/web/src/components/analytics/` if helpful (e.g. `AnalyticsKpis.tsx`, `ProfileBreakdowns.tsx`, `ArrivalPatterns.tsx`). Keep code cohesive and readable; avoid over-abstraction.
- `apps/web/src/components/loading/AnalyticsSkeleton.tsx`
- `apps/web/src/app/dashboard/analytics/loading.tsx`

Modify:

- `apps/web/src/app/dashboard/analytics/page.tsx` — replace placeholder with real page: `export const instant = false;`, wrap `<AnalyticsView />` in `<Suspense>` with skeleton fallback (or render skeleton fallback consistent with Leads page pattern).
- `apps/web/src/app/globals.css` — only if needed for Analytics-specific classes; prefer existing utilities/tokens.
- Optionally add new chart component(s) under `apps/web/src/components/charts/` only if existing charts truly cannot support the required visual (e.g. hero line/area with the three windows); keep existing exports intact and update `charts/index.ts` accordingly.
- Do **not** modify backend files, shared schemas, sidebar/topbar routes, or unrelated pages. No dependency changes.

---

## 9. Testing & Verification Requirements

### 9.1 Static checks

Run and pass:

```bash
npm run typecheck -w @lead-capture/web
cd apps/web && npx eslint .
```

(API should remain untouched; no need to modify backend tests. Optionally run existing typechecks/tests if you touched shared files — you should not touch them.)

### 9.2 Manual/browser verification

Use the existing local Playwright setup (outside the repo, e.g. `/tmp/opencode/verify-analytics.mjs`; global Playwright path `/home/moses/.npm-global/lib/node_modules/@playwright/test/node_modules/playwright/index.mjs`, Chrome executable `/usr/bin/google-chrome`, headless args `--no-sandbox --disable-webgl --disable-webgl2 --disable-3d-apis --disable-gpu`, use `domcontentloaded`; login via `POST /api/auth/login` using env credentials and set `localStorage["lce.token"]`, or sign in via UI). Verify at desktop 1440×1000 and mobile 390×844:

1. Login -> `/dashboard/analytics` loads with header, filters, KPIs, all chart cards; no console errors except existing `/favicon.ico` 404; no failed real API requests.
2. Default state with seeded data shows:
   - 10 total leads (All time / campaign scope as applicable)
   - 10 leads this month/year (December 2026)
   - 1 campaign created; 1 in selected range
   - 10 avg leads per campaign
   - 0% hot share (0 hot leads)
   - 0% conversion (0 converted leads, all 10 `new`)
   - Score donut = 100% unscored, counts 10 unscored
   - Status pipeline = 10 new, 0 others; no fake converted statuses
   - Profile breakdowns based on real seeded country/course/program/education values (hide empty dimensions)
   - Weekday/hour arrival charts render real dates (Dec 25, 2026 local; verify timezone handling is consistent)
   - Hero chart monthly shows 12-month window; switch to Yearly and Daily and verify real buckets/zero-fill/labels.
3. Campaign filter:
   - Select campaign -> URL `?campaign=<uuid>`; metrics/charts update from real data.
   - Select All campaigns -> URL updates cleanly; filters remain usable.
4. Date range filter:
   - `This month`, `This year`, `Last 12 months`, `All time` update URL `range=...` and metrics/charts accordingly (respect documented exceptions for this-month/this-year KPIs and hero fixed windows).
   - `Custom`: choose `from`/`to` range; verify inclusive bounds, empty/validation behavior, and URL params; test from > to validation and incomplete dates.
   - Clear filters restores defaults and URL.
5. Deep link/reload:
   - Open `/dashboard/analytics?range=last12&campaign=<uuid>&granularity=yearly` directly; state matches URL.
   - Invalid query values fall back gracefully without crash.
6. Live updates:
   - Verify LivePill shows Live; submit a real lead through `POST /api/public/campaigns/:id/leads` (or observe EventSource/socket) and confirm KPI/charts update without reload, socket pill state is real, and no duplicate lead row counts. Avoid altering seed data permanently unless noted as test data; if you add a verification lead, report it.
7. Truncation logic:
   - Unit-check pure functions with a synthetic >5000 fake array? Do not show fake data in UI. If practical, test pure function logic with a script/Node assertion; verify banner exact copy when `truncated` true via logic/unit test or temporary stub outside repo. Do not seed thousands of rows unnecessarily.
8. Mobile:
   - 390px page has no body horizontal overflow (`body.scrollWidth === 390`/`innerWidth`), filters usable, charts fit, text not clipped; capture screenshots.
9. Error/401:
   - Invalid/missing token redirects to `/login`; simulate API failure (e.g. intercept route) and verify error/Retry UI works and stale data behavior is reasonable.
10. Save verification scripts/screenshots outside repo (`/tmp/opencode/...`) and report paths; do not commit.

### 9.3 Definition of done checklist

- [ ] Real API data only; no mocks/fake metrics/fake controls.
- [ ] All filters (date range + custom + campaign) sync with URL, deep-link, clear, and work with live updates.
- [ ] KPI row complete and honest (7 KPIs with real calculations and edge-case handling).
- [ ] Hero Leads over time with Monthly last 12 / Yearly all years / Daily last 30 days works and is accessible/responsive.
- [ ] Campaign performance ranked bars + Campaigns created over time render real data and empty states.
- [ ] Score donut shows honest Unscored; never fabricates hot/warm/cold.
- [ ] Status pipeline + conversion honest; no status editing; links work.
- [ ] Profile breakdowns (countries, courses, program, education) from real data; empty dimensions hidden; no fabricated categories.
- [ ] Weekday/hour arrival patterns use real local timestamps.
- [ ] LivePill + socket updates work; reconnect refresh works; refresh button works.
- [ ] Loading skeleton, error/retry, 401 redirect, empty states (no campaigns / no matches), truncation banner exact copy.
- [ ] Dark design system, white flat primary buttons, lucide icons, responsive at 390px/1440px, reduced motion, accessibility.
- [ ] `export const instant = false;` preserved; Suspense wrapper; loading.tsx present.
- [ ] Typecheck + ESLint pass; browser verification completed; no backend/shared changes; no commits.

---

## 10. Known Pitfalls / Notes from Existing Work

- Next.js App Router + `useSearchParams` requires a `<Suspense>` boundary; keep the page as a server component that renders the Suspense-wrapped client view. Keep `export const instant = false;`.
- Import `Badge` from `@/components/ui/Badge`, not `@/components/ui/Badges` (the latter exports `LivePill`, `ScoreBadge`, `StatusPill`, `DeltaPill`).
- `buttonVariants` for link-styled buttons; regular actions use `Button` with `loading`/`disabled`/`icon` props where supported. Inspect shared Button API.
- `fetchOverviewSnapshot` uses parallel page fetches; with max 5000 leads that is at most 50 requests. Handle abort/stale responses and do not let an old snapshot overwrite a newer one (request key or cancellation).
- Server `GET /api/leads` orders `created_at DESC, id DESC`; snapshot is newest-first. Keep merge/dedupe deterministic; live events may arrive for any campaign, so compute metrics from the merged full snapshot rather than blindly incrementing a single counter unless careful with campaign/date filters. Recomputing from merged leads is simplest and avoids double-counting.
- Dates: backend date-only filters expand to UTC boundaries, but Analytics filters are client-side local calendar dates. Use local helpers from `overview.ts` and test that seeded leads created “today” appear in This month/year and correct local weekday/hour.
- Score is `LeadScore | null`; never coerce null to hot. Status is string; compare normalized lowercase for conversion and display existing labels/title-case for unknown statuses.
- Current real dataset has 10 unscored/new leads; don't “fix” this in UI by inventing scores or statuses. The honest output is the point of guardrails A1/A2.
- Dev DB and admin credentials are in `.env`; never print secrets or PII in logs, URLs, or analytics output.
- Do not commit; leave dev servers/logs as they are unless you start an isolated instance for verification.
