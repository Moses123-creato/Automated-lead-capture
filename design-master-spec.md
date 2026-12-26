# Lead Capture Engine — Design Master Spec

> Status: **Draft v1.0 — awaiting approval of this spec and of the Overview concept (§10).**
> Owner: Design / Frontend. Audience: any AI or human agent building the admin dashboard UI.
> Companion documents: `product brief.md` (product truth), `README.md` (API + realtime contract), `packages/shared/src/index.ts` (Zod contracts).
> **Precedence:** this spec is the visual + structural authority for the admin dashboard. Where it refines `product brief.md` §8–§11 (dark-black canvas, Aurora, glass tokens, component sourcing), this spec wins. Product scope, copy meaning, API shapes and data rules still come from `product brief.md` and `README.md`.

---

## 1. What we are building (and what we are NOT building)

We are building the **admin dashboard front view** of the existing Lead Capture Engine product. The backend already exists:

- Express 5 + Socket.IO API (`apps/api`, port 4000)
- PostgreSQL + SQL migrations (`db`)
- Shared Zod contracts (`packages/shared`)
- Seed/admin bootstrap (`npm run admin:create`, `npm run db:migrate`)

The UI is **not** an independent design system with fake data. Every card, button, chart, badge, feed row, QR action and page is a view over the real API, real database rows and the real Socket.IO stream. If a button exists, it must do its real job or be disabled with a truthful reason. No decorative sidebar links, no invented metrics, no lorem ipsum, no hard-coded sample numbers in the app runtime.

What the product is: a single-client, QR-driven lead capture tool for admissions events. A visitor scans a QR code, fills the public mobile form (offline-tolerant, idempotent replay), and the admin sees the lead arrive live in the dashboard and exports `.xlsx`.

One-liner: **Scan. Submit. Watch leads arrive live.**

---

## 2. Delivery order and approval gates

The build happens in gated phases. Do not skip ahead.

| Gate | Deliverable | Done when |
|---|---|---|
| **0 — This document** | `design master spec.md` | User approves the spec + Overview concept (§10) |
| **1 — Overview page** | Working `/dashboard` page on the real shell, real API, real socket, real auth. Includes minimal dashboard shell (sidebar catalog, topbar, login route `/login`, auth guard) and temporary honest placeholders for the other four routes so nothing 404s. | Renders live real data; user says "I like it" |
| **2 — Design system** | Tokens + primitives + shell patterns extracted into reusable components, documented in `DESIGN_SYSTEM.md`; applied to Overview without visual regression | User approves the extracted system |
| **3 — Remaining dashboard pages** | Leads, Campaigns, Campaign detail (QR + form editor), Analytics, QR Codes | Each page wired, loading/empty/error/live states done, reviewed |
| **4 — Public form UI** | Mobile-first public form at `/f/:campaignId` (offline outbox, idempotent replay) | Separate pass, informed by this system but designed for visitors |

**Now (this turn): Gate 0 only.** The Overview page is described in §10 as a concept for approval; implementation starts only after the user approves.

---

## 3. Non-negotiable principles

1. **Real backend or nothing.** Data comes from `GET /api/leads`, `GET /api/campaigns`, auth from `POST /api/auth/login`, live updates from Socket.IO `lead:created`. No mock datasets in app code.
2. **Dark black canvas first.** The dashboard background is near-black. Colour comes from glass tint, accent cyan/blue, semantic scores/statuses and the bottom Aurora — never from a bright page background.
3. **Glass is a material, not a border-radius.** Every card is a glass surface: translucent white fill (4–8%), backdrop blur, 1px light border, top inner highlight, deep soft shadow, optional accent tint gradient.
4. **Aurora lives under every dashboard page.** One soft, animated green/blue Aurora rising from the bottom of the viewport behind the content. Never on top of content, never interactive.
5. **Real icons only.** Icons come from `lucide-react` (a real, maintained icon library). No AI-drawn icon SVGs, no hand-invented glyph paths, no emoji as icons.
6. **Charts are informative, not decorative.** Every chart has a real data source, honest axes/labels, a hover/scrub interaction, an empty state and a reduced-motion state. Charts follow the TailAdmin visual grammar implemented with **Recharts**.
7. **One family, one scale.** Montserrat only, self-hosted from `/Montserrat`. No Google Fonts network call. Tabular numbers for every KPI and count.
8. **Every screen answers: what happened, what needs me, what do I do next.**
9. **No dead-end UI.** Every control either works, navigates, or is visibly disabled with a reason.
10. **Accessibility and motion are part of done.** Focus-visible rings, keyboard-operable scrubber, WCAG AA contrast on glass, `prefers-reduced-motion` honored by Aurora, charts, counters and skeleton shimmer.

---

## 4. Connection contract — UI is the front of the existing backend

### 4.1 Endpoints the dashboard consumes (already implemented — do not change shapes)

| Purpose | Method + path | Response |
|---|---|---|
| Login | `POST /api/auth/login` `{ email, password }` | `200 { token, expiresIn, admin: { id, email } }` |
| Session check | `GET /api/auth/me` (Bearer) | `200 { admin }` |
| List campaigns | `GET /api/campaigns` | `200 { campaigns: Campaign[] }` newest first |
| Create campaign | `POST /api/campaigns` `{ name }` | `201 { campaign }` (default 10-field schema applied server-side) |
| Get campaign | `GET /api/campaigns/:id` | `200 { campaign }` |
| Update campaign | `PATCH /api/campaigns/:id` `{ name?, field_schema? }` | `200 { campaign }` |
| Delete campaign | `DELETE /api/campaigns/:id` | `204`, or `409 CAMPAIGN_HAS_LEADS` with `details.leadCount` |
| List leads | `GET /api/leads?page&pageSize&campaign&status&score&from&to&search` | `200 { leads: LeadDTO[], pagination: { page, pageSize, total, totalPages } }` newest first, pageSize max 100 |
| Public form definition | `GET /api/public/campaigns/:id` | `200 { id, name, fields }` |
| Public submit | `POST /api/public/campaigns/:id/leads` `{ client_uuid, data }` | `201 { lead }` or idempotent `200 { lead }` |

`Campaign = { id, name, fieldSchema, createdAt, updatedAt }`.
`LeadDTO = { id, campaignId, campaignName, clientUuid, data, score, status, createdAt }` where `score` is `"hot" | "warm" | "cold" | null` (null = unscored; backend stores new leads with `score: null`, `status: "new"`).

Errors everywhere use `{ error: { code, message, details?, requestId? } }`.

### 4.2 Realtime

- Socket.IO is served from the same API origin (default `http://localhost:4000`), admin JWT passed as `auth: { token }`.
- Event `lead:created` carries a **full `LeadDTO`**. On receipt, the dashboard prepends/appends that lead into its client store and recomputes overview metrics without refetching. Unknown events are ignored.
- Connection states surfaced in the topbar: `Live` (green dot, breathing pulse), `Reconnecting…` (amber dot), `Offline` (grey dot). On reconnect, refetch the lead/campaign snapshot to close any gap.
- Auth failure with `UNAUTHORIZED` → clear token, redirect `/login`.
- Realtime failure must never break the page; REST snapshot remains the source of truth.

### 4.3 Auth & session (frontend)

- Login page `/login` (glass card on black + Aurora, Montserrat, email + password, real `POST /api/auth/login`).
- Token persisted in `localStorage` under `lce.token` (v1 single-admin; no refresh-token flow exists on the API).
- `GET /api/auth/me` validates the session on shell mount. Invalid/expired → `/login`.
- Sign out (sidebar footer) clears token, disconnects socket, returns to `/login`.
- API base URL from `NEXT_PUBLIC_API_URL`, default `http://localhost:4000`. Public form URL base from `NEXT_PUBLIC_PUBLIC_URL`, default `window.location.origin` (dev: `http://localhost:3001`).

### 4.4 Client data layer (to be built in Gate 1)

```
apps/web/src/lib/api.ts          typed fetch wrapper: auth header, ApiError {code,message,details,status}
apps/web/src/lib/auth.ts         token get/set/clear, useAdminSession()
apps/web/src/lib/realtime.ts     createAdminSocket(token) + useLeadStream(onLead) hook
apps/web/src/lib/overview.ts     PURE aggregation functions: buildOverview(campaigns, leads, now)
apps/web/src/lib/format.ts       number, percent, relative time, initials, date helpers
```

- **Snapshot strategy for Overview:** `GET /api/campaigns` + paginated `GET /api/leads?pageSize=100` loop over `totalPages` to build the in-memory lead list, then `buildOverview` computes all metrics client-side. This is correct for the v1 single-client volume. Safety cap 5,000 leads with a visible note if exceeded (and a future server aggregate endpoint proposed in §14 — not built without approval).
- **Live merge:** dedupe by `lead.id` (and `clientUuid`) when a `lead:created` event arrives; ignore if already present.
- No secrets or PII in console logs, URLs or analytics. Lead drawer is the only place full PII is rendered.

---

## 5. Finalized information architecture (sidebar catalog)

Sidebar has exactly five navigation items. Every item leads to a real functional page. No Settings, Team, Integrations, Messaging, Help, or Billing.

| # | Label | Route | Purpose |
|---|---|---|---|
| 1 | **Overview** | `/dashboard` | Home command center: KPIs, live lead arrival feed, lead flow, arrivals, mix, pipeline, top campaigns, QR quick share |
| 2 | **Leads** | `/dashboard/leads` | Full live lead table, search, filters (campaign, date range, score, status), lead detail drawer, export full/filtered `.xlsx` |
| 3 | **Campaigns** | `/dashboard/campaigns` | Campaign list with lead counts; create campaign; open campaign detail |
| 3a | Campaign detail | `/dashboard/campaigns/:id` | QR panel (download/print/copy/open form), form editor + live preview, rename, delete rules (blocked when campaign has leads) |
| 4 | **Analytics** | `/dashboard/analytics` | Read-only reporting computed only from lead + campaign data (date range + campaign filters) |
| 5 | **QR Codes** | `/dashboard/qr` | All campaign QRs in one place: download PNG, print sheet, copy link, open form |

- Lead detail is a **drawer** (opens over Leads, and from Overview's live feed). It is not a sidebar item.
- Export is an **action on Leads**, not a page.
- Campaign detail is a **sub-page** of Campaigns (sidebar keeps Campaigns active).
- Auth entry `/login` is outside the shell. Public form `/f/:campaignId` is a separate visitor surface (Gate 4).

### 5.1 Shell layout

```
┌────────────────────┬──────────────────────────────────────────────────────┐
│ Sidebar 260px      │ Topbar 68px sticky glass                              │
│ (collapsible rail  │  page title / breadcrumb · live badge · date · admin  │
│  to 76px desktop)  ├──────────────────────────────────────────────────────┤
│ Brand              │                                                      │
│                    │  Page content (max 1440px, gutter 28/16px)           │
│ Overview           │  ┌ KPI row ┐ ┌ charts ┐ ┌ feed + QR ┐                 │
│ Leads              │                                                      │
│ Campaigns          │                                                      │
│ Analytics          │                                                      │
│ QR Codes           │                                                      │
│                    │                                                      │
│ admin email        │                                                      │
│ Sign out           │                                                      │
└────────────────────┴──────────────────────────────────────────────────────┘
   ▲ Aurora layer: fixed behind everything, rising from the bottom of the page
```

- Sidebar: detached floating glass panel (12–16px inset, radius 24px) on black, full height minus inset. Brand lockup top ("Lead Capture Engine" or "LCE · Admissions" with lucide `ScanLine`/`QrCode` mark in an accent-gradient tile). Nav rows: lucide icon 18px + label 14px/600; active row = accent-tinted glass pill + 3px accent bar on the left + icon in `#37D5FF`; hover = white 6% wash. Lead count badges appear only when real (e.g. no fake counts).
- Sidebar footer: signed-in admin email (truncated, title attr) + Sign out button (`LogOut` icon).
- Topbar: sticky glass; left = current section title (derived from route) or breadcrumb on sub-pages; right = `Live` connection badge, today's date, admin avatar initials. No fake search/notification/theme controls (dark only in v1).
- Mobile `< 1024px`: sidebar becomes an off-canvas glass drawer from left with overlay, focus trap, Esc closes, body scroll lock. Hamburger in topbar. Safe-area padding respected.
- Content area sits above Aurora (`z-0` Aurora, `z-10` shell/content).

### 5.2 Top-level routes

`/` → redirect to `/dashboard` (or `/login` if unauthenticated).
`/login` → sign-in.
`/dashboard/*` → auth-guarded shell.
`/f/:campaignId` → public form (Gate 4; out of scope for dashboard gates but reserved).

---

## 6. Visual direction — "Midnight Aurora"

Mood: a calm, premium control room at night. Deep black canvas, frosted glass instruments, cool cyan/blue signals, hot-lead warmth used sparingly, and a soft green/blue aurora breathing at the bottom of the screen. Quiet by default; lively only when data moves.

### 6.1 Colour tokens

| Token | Value | Use |
|---|---|---|
| `--bg` | `#04060B` (page black; body `#000` edge) | Canvas |
| `--bg-elevated` | `#0A1020` | Popover/solid fallback |
| `--text` | `#F4F7FF` | Primary text, KPI numbers |
| `--text-muted` | `#A9B4D0` | Secondary text, axis labels |
| `--text-faint` | `#6F7C9E` | Captions, placeholders, header labels |
| `--accent` | `#4F7CFF` | Primary blue (buttons, primary series) |
| `--accent-2` | `#37D5FF` | Cyan (gradient end, active states, New status) |
| `--accent-grad` | `linear-gradient(135deg, #4F7CFF, #37D5FF)` | Primary button, active bar, brand chip |
| `--live` | `#3DDC97` | Live dot, Converted, positive delta |
| `--danger` | `#FF5C7A` | Errors, destructive, negative delta |
| `--warning` | `#FFB547` | Warm score, caution |
| **Score** hot | `#FF6B5E` | Hot badge, donut segment |
| **Score** warm | `#FFB547` | Warm badge, donut segment |
| **Score** cold | `#5FA8FF` | Cold badge, donut segment |
| **Score** unscored | `#6F7C9E` | Unscored badge, donut segment |
| **Status** new | `#37D5FF` | New pill |
| **Status** contacted | `#5FA8FF` | Contacted pill |
| **Status** qualified | `#A78BFA` | Qualified pill |
| **Status** converted | `#3DDC97` | Converted pill |
| **Status** archived | `#7B86A3` | Archived pill |
| **Aurora stops** | `['#1B4DFF', '#22E3A6', '#2BD5FF']` | Dashboard bottom Aurora |
| **Chart grid** | `rgba(255,255,255,0.06)` | Cartesian grid |
| **Chart cursor** | `rgba(55,213,255,0.35)` dashed | Hover crosshair |

Score/status palette follows `product brief.md` §8; tokens exist for all states even though the backend currently only emits `score: null` and `status: "new"` (see §14, Assumption A1).

### 6.2 Glass material (sourced from `glassmorphism-reference/react-glass-ui`)

We take the **card material and variant thinking** from `glassmorphism-reference/react-glass-ui` (`GlassCard.tsx`, `styles/globals.css`, `tailwind.config.js`) and adapt it to Tailwind v4 CSS custom properties. We do not import the package (it depends on framer-motion + a separate token set); we reproduce its recipe with our tokens.

Reference recipe (verbatim intent):
- fill `rgba(255,255,255,0.04–0.08)` (`bg-glass-card/70`), `backdrop-filter: blur(24–40px)` + `saturate(140–160%)`
- 1px `border-white/10–15`
- `border-radius: 20px` (sm 12, lg 24)
- shadow `0 8px 32px rgba(0,0,0,0.3)` up to `0 24px 60px -22px rgba(0,0,0,0.75)`
- inner top light `inset 0 1px 0 rgba(255,255,255,0.10)`
- optional glow border variants (`glow`, `glow-violet`, `glow-pink`)

Our `.glass` surface (final):
```css
--glass-fill: rgba(255, 255, 255, 0.055);
--glass-fill-strong: rgba(255, 255, 255, 0.085);
--glass-border: rgba(255, 255, 255, 0.10);
--glass-border-hi: rgba(255, 255, 255, 0.18);
--glass-blur: blur(24px) saturate(150%);
--glass-shadow: 0 24px 60px -24px rgba(0, 0, 0, 0.78), 0 2px 10px rgba(0, 0, 0, 0.35);
--glass-inner: inset 0 1px 0 rgba(255, 255, 255, 0.10);
--glass-tint: linear-gradient(135deg, rgba(79, 124, 255, 0.10), rgba(55, 213, 255, 0.035) 55%, transparent 85%);
```

Variants:
- `default` — fill + tint + blur + border + inner + shadow.
- `elevated` — fill-strong, deeper shadow (modals, drawer, popovers).
- `interactive` — hover lifts `translateY(-2px)`, border brightens to `--glass-border-hi`, shadow deepens. Only for clickable cards.
- `glow` — accent border `rgba(55,213,255,0.28)` + soft cyan outer glow. Used sparingly for the QR/share card and live-feed "new arrival" flash.
- Fallback `@supports not (backdrop-filter: blur(1px))`: fill → `rgba(12,18,34,0.92)`.

Rules: glass sits only over black + Aurora; content overflow hidden; no double-nesting glass inside glass beyond one inset panel (inset panels use `rgba(255,255,255,0.04)` + 1px border, no second blur to protect performance).

### 6.3 Typography — Montserrat

- Self-host `Montserrat-VariableFont_wght.ttf` (+ italic only if needed) from `/Montserrat` via `next/font/local` → `--font-montserrat`. Copy fonts into `apps/web/src/app/fonts/` (with `OFL.txt`). Never Google Fonts CDN.
- Weights: 500 body, 600 secondary/controls, 700 labels/titles, 800 headings & KPI numbers. No 300/400 light weights in chrome.

| Token | Size / line-height | Weight | Tracking | Use |
|---|---|---|---|---|
| `display` | 38–40 / 44 | 800 | -0.03em | KPI values, big numbers |
| `h1` | 28–30 / 36 | 800 | -0.02em | Page title |
| `h2` | 20–22 / 28 | 700 | -0.015em | Section title |
| `h3` | 16 / 24 | 700 | -0.005em | Card title |
| `body` | 14.5 / 22 | 500 | 0 | Default text |
| `small` | 13 / 18 | 500–600 | 0 | Meta, table cells |
| `label` | 12 / 16 | 700 | 0.02em | Chips, buttons |
| `overline` | 11.5 / 16 | 700 | 0.09em uppercase | Card eyebrows, KPI labels |

Floor: 11.5px only for uppercase overline labels; body never below 13px. Numbers: `font-variant-numeric: tabular-nums`.

### 6.4 Shape, spacing, elevation

- Radii: cards `24px` (`--radius-card`), nested panels `16px`, inputs/buttons `12px`, icon buttons `12px`, badges/pills `999px`, chart tooltips `14px`.
- Spacing: 4px base. Page gutter 28px desktop / 16px mobile. Card padding 22–24px. Grid gap 18–20px. Section gap 20–24px.
- Content max-width 1440px centered.
- Grid: 12-column fluid.
- Focus: `outline: 2px solid #37D5FF; outline-offset: 2px` visible on `:focus-visible` only.
- Scrollbars: thin, thumb rgba(255,255,255,.16), radius 999px.

### 6.5 Density with air

Default cards are generous (22–24px padding). KPI cards compact (18–20px). Overview above the fold at 1440×900 must show: topbar, page header with actions, 4 KPI cards, and the top of at least two charts.

---

## 7. Background atmosphere — Aurora under every dashboard page

- Canvas: fixed near-black base (`#04060B` → black vignette at edges). No bright gradient, no light mode in v1.
- **Aurora:** React Bits `Aurora` component (full source in Appendix B), mounted once in the dashboard shell behind all content, `aria-hidden`, `pointer-events-none`, rising from the **bottom** of the viewport. It must read as a soft green/blue light spill along the bottom edge, never as a wall of colour and never behind text so strongly that contrast drops.

Shell placement:
```
<DashboardShell>
  <div class="aurora-layer" aria-hidden="true">   <!-- fixed inset-0 z-0 overflow-hidden pointer-events-none -->
     <div class="aurora-wrap">                      <!-- absolute inset-x-0 bottom-0 h-[58vh] opacity + top mask -->
        <Aurora ... />
     </div>
  </div>
  ...sidebar, topbar, main (relative z-10)...
</DashboardShell>
```

Dashboard Aurora configuration:
```tsx
<Aurora
  colorStops={['#1B4DFF', '#22E3A6', '#2BD5FF']}
  direction="bottom"
  height={0.42}
  amplitude={0.85}
  blend={0.72}
  speed={0.55}
  scale={0.8}
  glow={0.85}
  brightness={0.72}
  opacity={0.55}
  layers={2}
  intro
  mouseInteraction
  dpr={2}
  className="h-full w-full"
/>
```
Wrapper styling: `height: 58vh; bottom: 0`; top fade with `mask-image: linear-gradient(to bottom, transparent 0%, black 38%, black 100%)`; `opacity` tuned so the aurora never lifts black text areas; cards sit above it with glass blur pulling the colour through faintly. Page content bottom padding (`padding-bottom: 48px`) gives the aurora room to be seen.

Rules:
- Aurora is **not** placed inside individual cards; one instance per shell, shared by every dashboard page. (It naturally appears "under each page" because the shell persists across route changes.)
- Tabs hidden / offscreen → Aurora pauses (`IntersectionObserver` + `visibilitychange` built into the component).
- `prefers-reduced-motion: reduce` → the component freezes motion and renders static; also pass `paused` if the user toggles reduced motion.
- No WebGL2 → component returns nothing; shell fallback adds a static radial gradient: `radial-gradient(60% 50% at 50% 100%, rgba(34,227,166,0.18), transparent 70%), radial-gradient(45% 40% at 70% 100%, rgba(43,213,255,0.14), transparent 70%)`.
- Login page uses the same Aurora layer (so the product feels whole) with slightly lower opacity.

---

## 8. Motion system

| Motion | Spec |
|---|---|
| Card entrance (`rise`) | `opacity 0 → 1`, `translateY(10px → 0)`, 320ms `cubic-bezier(0.22, 1, 0.36, 1)`, staggered 50–60ms per card via inline `animationDelay`; page header no delay |
| Route loading (`loading.tsx`) | Glass skeletons matching final layout with shimmer sweep 1.4s linear infinite (see §9.1) |
| Skeleton fill | `linear-gradient(90deg, white 6%, white 13% 50%, white 6%)`, `background-size: 200% 100%`, radius matches final element |
| Live dot | 6px green dot with soft glow, 1.6s breathing opacity/scale |
| New lead flash | Feed row enters with `rise` + brief accent-tinted background that fades over 1.6s; KPIs tween numbers over 400ms |
| Chart draw | Recharts `animationDuration={1000}`, `animationEasing="ease-out"`; donut animates sweep on mount; bars grow from baseline |
| Chart hover / cursor | Recharts `Tooltip` with custom glass tooltip; `cursor` = 1px dashed cyan line (area/line) or soft translucent bar (bar); `activeDot` r=5 with 2px black stroke and cyan halo; bar hover brightens and lifts 1px |
| ActivityRibbon scrub | Built-in damped spring readout roll + crosshair + dot; drag/click/hover + arrow keys; ~80–260ms cursor glide |
| Button press | scale 0.98 on `:active`; primary button hover brightens gradient |
| Modal / drawer | overlay backdrop blur fade 180ms; panel slide/fade 220ms ease-out; reduced motion → instant |
| Toast | slide-up 180ms, auto-dismiss 4s |

Reduced motion: `@media (prefers-reduced-motion: reduce)` collapses entrance animations and skeleton shimmer to static; Recharts `isAnimationActive={false}` (via a `useReducedMotion` hook); Aurora static; ActivityRibbon already honours reduced motion internally (instant readout, no glide). `scroll-behavior` not smooth by default.

Cursor interactions required by user: chart hover cursors (Recharts cursor line/highlight + glass tooltip), ActivityRibbon scrubber, and pointer-aware Aurora reach. All optional, none required to read data.

---

## 9. Component & asset sourcing

### 9.1 Loading effect — reference: `Blissful-kids`

`/home/moses/projects/Blissful-kids/src/app/(shell)/loading.tsx` + `globals.css` are the reference for how every page loads.

- Each dashboard route exports a `loading.tsx` (or Suspense fallback) that mirrors the **exact final layout** with glass panels containing `.skeleton` blocks (no spinners, no generic grey page).
- Skeleton pattern from Blissful Kids:
```tsx
<div className="glass p-5" style={{ borderRadius: 24 }}>
  <div className="skeleton h-4 w-40 rounded-full" />
  ...
</div>
```
with CSS:
```css
@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
.skeleton {
  background: linear-gradient(90deg,
    rgba(255,255,255,0.06) 0%,
    rgba(255,255,255,0.13) 50%,
    rgba(255,255,255,0.06) 100%);
  background-size: 200% 100%;
  animation: shimmer 1.4s linear infinite;
}
```
- Also use the same approach for client-data loading: first paint renders the page skeleton until the snapshot resolves (avoid layout shift; skeleton cards match final card dimensions).
- Stagger card reveal with `.rise` (320ms, 50–60ms delays) — same as Blissful Kids' dashboard.
- Blissful Kids also models the dashboard grid (`PageHeader` overline/title/subtitle/actions → KPI grid → 2/3 + 1/3 chart row → list cards), which Overview follows.

### 9.2 Charts — reference: TailAdmin + Recharts

Reference repo: `TailAdmin/free-nextjs-admin-dashboard` (GitHub). We borrow its **visual grammar**, not its code (it uses ApexCharts; we implement with Recharts as instructed):

- Stat cards: small icon chip, muted label, large bold value, delta pill with up/down arrow, optional micro-sparkline.
- Chart card header: title + optional subtitle on the left; range toggle / “View all” link on the right; header sits inside the same glass card.
- Area/line: smooth `type="monotone"`, 2.5px stroke, vertical gradient fill fading to 0, horizontal dashed grid only, no axis lines, muted 12px tick labels, active dot ring, dashed hover cursor.
- Bar: rounded top corners (`radius={[6,6,0,0]}` vertical, `[0,6,6,0]` horizontal), thin bars, soft track; hover highlight.
- Donut: thick ring, center total label, legend rows with colored dot + name + value + percent.
- Tooltip: dark glass panel with title, colored markers and tabular numbers.
- Monthly/yearly toggle pattern, ranked horizontal bars, profile breakdown lists.

Recharts technical rules:
- Wrap in `ResponsiveContainer` with a parent that has explicit height (`minWidth={10} minHeight={10}` guard), `height` 260–300px for main charts.
- Always custom `content={<GlassTooltip />}`; never default tooltip styling.
- Axis ticks inherit `--text-faint`; grid `stroke="rgba(255,255,255,0.06)" strokeDasharray="4 6"`; no vertical grid on area charts.
- All charts `isAnimationActive={!reducedMotion}`; `animationDuration={1000}`, `animationEasing="ease-out"`; donut `animationBegin={120}`.
- Every chart handles: loading (skeleton block same height), empty (`EmptyChart` with lucide icon + one-line message), single data point (still render dot), large numbers (compact formatting e.g. `1.2k` only on axes).

Chart components (built in Gate 1/2):
`LeadFlowChart` (area), `ScoreDonutChart` (donut), `PipelineBars` (status counts + conversion), `CampaignRankBar` (ranked horizontal bars), `ProfileBreakdownBars` (country/course/etc. for Analytics), `CampaignsCreatedChart` (bar over time, Analytics), `ArrivalPatternChart` (day-of-week / hour, Analytics), `ActivityRibbonCard` (React Bits ActivityRibbon wrapper).

### 9.3 Icons — real icon library only

- Library: **`lucide-react`** (install in `apps/web`). Use named imports only.
- Sizes: 16 (inline/meta), 18 (buttons/nav), 20 (card headers, icon chips), 22–24 (empty states, feature tiles), 28+ only for large empty/onboarding illustration.
- Stroke: default `2` for 16–20px, `1.75` for 24px+; round caps/joins.
- Icon chips: 36–40px rounded-12 tile, tinted background `color-mix(in srgb, color 14%, transparent)`, icon in the semantic color, 1px matching border. Each KPI gets a distinct real icon (e.g., `Users`, `UserPlus`, `Flame`, `BadgeCheck`).
- Suggested icon map: Overview `LayoutDashboard`, Leads `Users`, Campaigns `Megaphone`, Analytics `ChartNoAxesCombined`/`ChartColumn`, QR Codes `QrCode`, New campaign `Plus`, Open form `ExternalLink`, Export `Download`, Search `Search`, Filter `SlidersHorizontal`, Sign out `LogOut`, Live `Radio`/dot, Hot `Flame`, Warm `Sun`/`ThermometerSun`, Cold `Snowflake`, Unscored `CircleDashed`, statuses `Sparkles`(new)/`PhoneCall`(contacted)/`BadgeCheck`(qualified)/`Trophy`(converted)/`Archive`(archived), Copy `Copy`, Download PNG `Download`, Print `Printer`, Refresh `RefreshCw`, Trash `Trash2`, Chevron `ChevronRight`, Menu `Menu`, Close `X`, Empty inbox `Inbox`, Error `TriangleAlert`, Check `Check`.
- No emoji in dashboard chrome. No hand-drawn SVG icon paths. Brand glyph may use a lucide icon in a gradient tile (no custom logo yet).

### 9.4 Glass cards — reference: `glassmorphism-reference/react-glass-ui`

Reference: `GlassCard.tsx` (CVA variants default/elevated/outlined/glow, padding sm–xl, radius sm–full, hoverable, innerLight, entrance `opacity 0, y 10`). We adopt:
- `GlassCard` component with props `variant: "default" | "elevated" | "interactive" | "glow"`, `padding: "none" | "sm" | "md" | "lg"`, `accent?: "blue" | "cyan" | "green" | "amber" | "rose" | "violet" | "neutral"`, `as`, `className`, `children`.
- Built with Tailwind v4 tokens (§6.2) — no framer-motion dependency; entrance via `.rise` CSS.
- `GlassPanel` = nested non-blurred inset panel (`bg-white/[0.04] border border-white/[0.06] rounded-2xl`).
- Outer glass card radius 24, padding 22–24 default. Hover lift only when interactive.

### 9.5 ActivityRibbon — React Bits (full source Appendix A)

- **Purpose in product:** interactive hourly arrivals scrubber. It is a first-class Overview chart, not decoration.
- **Install location:** `apps/web/src/components/charts/ActivityRibbon.tsx` (copy Appendix A). Zero dependencies beyond React.
- **Props and defaults:** exactly as documented in Appendix A (data, label, unit, index/defaultIndex, onIndexChange, formatValue, color, width, height, strokeWidth, rounded, showGrid, showDelta, showRange, className). Default width 388, height 115, color `#9280ff`.
- **Dark-glass adaptation (mandatory, colours only — keep math, physics, keyboard, pointer logic untouched):**
  The source uses `light-dark()` CSS colours and a solid card base. In our copy, replace the colour utilities with our tokens via className / a small token map:
  - root: transparent background, no default shadow, text `#F4F7FF`, `--ac-base: #0A1020`, `--ac-muted: #8FA0C4`.
  - delta positive `#3DDC97`, negative `#FF5C7A`.
  - grid line + stamp: stamp bg `#EAF2FF`, text `#04060B`; grid uses currentColor at low opacity.
  - `color` prop: `#37D5FF` (cyan) on Overview.
  - Active fill gradient uses the passed `color`; keep.
- **Usage in Overview:**
```tsx
<ActivityRibbon
  label="Arrivals by hour"
  unit="leads"
  data={hourlyArrivals}            // 24 buckets, oldest → newest, labels "14:00"
  color="#37D5FF"
  width={360}                      // max-width 100% on smaller containers
  height={120}
  defaultIndex={hourlyArrivals.length - 1}
  formatValue={(v) => v.toLocaleString('en-US')}
  onIndexChange={(i, p) => setSelectedHour(p)}
/>
```
- The card wrapping it carries the title/eyebrow and a caption of the scrubbed hour ("14:00 · 3 leads"), updating live from `onIndexChange`; when a new lead arrives, data recomputes and the ribbon stays on the last sample by default.
- Accessibility is built in (`role="slider"`, arrow/Home/End/PageUp/PageDown keys); do not remove. Ensure it stays keyboard-focusable and the focus ring is our cyan ring.

### 9.6 Aurora — React Bits (full source Appendix B)

- **Install location:** `apps/web/src/components/background/Aurora.tsx` (copy Appendix B). Zero dependencies beyond React. WebGL2.
- Rendered once in the dashboard shell per §7. Props already documented in Appendix B.
- Config for the product is fixed in §7. Do not scatter multiple Aurora instances in cards.
- Fallback without WebGL2 handled by shell CSS (§7).

### 9.7 Iconic / visual assets

- Fonts: `/Montserrat` (OFL).
- No stock photos, no AI-generated illustrations, no generated icons in the dashboard. Visual interest comes from glass, data, chart gradients, Aurora, and lucide icons.
- QR codes are generated deterministically from campaign URLs (client-side `qrcode` package in Gate 3) — real QR, never a placeholder image.

---

## 10. Overview page — design concept (Gate 1, for approval)

**Role:** the admissions team's live command center. In one screen: how many leads, how fast they're arriving, which are hot, where they stand in the pipeline, which campaigns perform, and the newest arrivals as they happen.

**Route:** `/dashboard`. **Sidebar:** Overview active.

### 10.1 Page header (not a glass card)

Left:
- Overline `OVERVIEW` (uppercase, 11.5px, 700, tracking .09em, cyan `#37D5FF`).
- H1: `Lead overview` (or time-aware greeting as subtitle). Keep the title stable: **"Overview"** with subtitle "Live admissions pipeline for [latest campaign name or 'all campaigns']." Actually final copy: overline `COMMAND CENTER`, title `Overview`, subtitle `A live view of every lead captured at your events.`
- Live indicator pill beside the title area: `● Live` (green breathing dot) when socket connected; `Reconnecting…` amber; `Offline` muted. Clicking reconnects/refetches.

Right:
- Secondary glass button `Open form` (`ExternalLink`, opens newest campaign's public form `/f/:id` in new tab; disabled with tooltip "Create a campaign first" if none).
- Primary gradient button `New campaign` (`Plus`, opens the create-campaign modal → `POST /api/campaigns` → updates list, toast "Campaign created").
- On mobile these collapse to icon buttons or stack under the title.

### 10.2 Row 1 — KPI stat cards (4 across ≥1280; 2×2 tablet; 1 col mobile)

Each card: glass `default`, 20px padding, radius 24, icon chip top-left + label, 38px/800 tabular value, delta pill or hint line. Entrance `.rise` stagger 0/60/120/180ms. Clicking navigates where meaningful (KPI cards link to Leads with matching filter; cursor + hover lift only where a link exists).

| Card | Label | Value | Icon chip | Sub-line | Data |
|---|---|---|---|---|---|
| 1 | `Total leads` | all-time count | `Users`, blue/cyan tint | `+N this week` (green if >0) | count of leads; week = last 7 days local |
| 2 | `Leads today` | today's count | `UserPlus`, cyan tint | delta pill vs yesterday (`+12.5%` / `—`) | local-day boundaries |
| 3 | `Hot leads` | count with `score === "hot"` | `Flame`, hot `#FF6B5E` tint | `X% of all leads` | share = hot / total (0% if total 0) |
| 4 | `Conversion rate` | `converted / total` percent, 1 decimal | `BadgeCheck`, green tint | `N converted` | status === "converted" |

Link targets: Total leads → `/dashboard/leads`; Hot leads → `/dashboard/leads?score=hot`; Conversion → `/dashboard/leads?status=converted`; Leads today → `/dashboard/leads?from=today&to=today`.

Empty values: show `0` with honest sub-lines (`No leads yet`), never `NaN`/`Infinity`.

### 10.3 Row 2 — Lead flow (2/3 width) + Arrivals by hour (1/3 width)

**Lead flow card** (glass, 24px padding):
- Header: eyebrow `LEAD FLOW`; title `Leads over time`; big inline total for the active window + delta pill vs previous equal window; right side segmented control `7 days | 14 days | 30 days` (default `14 days`). Maybe 7/30 only? Keep three; default 14.
- Recharts `LeadFlowChart` (~280px tall): smooth area, cyan/blue gradient stroke (`#4F7CFF → #37D5FF`), gradient fill fading to transparent, dashed horizontal grid, day labels (e.g., `12 Dec`) thinned on mobile, glass tooltip (`12 Dec · 6 leads` + campaign detail if needed). Hover shows dashed cyan cursor line and halo active dot.
- Footer hint line (small, faint): `Total for the selected window · includes live arrivals`.
- Loading: skeleton header + 280px block. Empty (campaigns exist, no leads): `EmptyChart` — lucide `Inbox`/`ChartColumn`, "No leads in this window yet", secondary line "Share a campaign QR to start collecting." When zero campaigns: the whole page shows onboarding variant (§10.7).

**Arrivals by hour card** (glass, 24px padding):
- Header: eyebrow `TODAY'S RHYTHM`; title `Arrivals by hour`; right small muted `last 24h`.
- The React Bits `ActivityRibbon` (cyan `#37D5FF`), 24 rolling hourly buckets ending at the current hour, labels `HH:00`. Scrub any bucket to see its count and delta in the ribbon; the card adds a footer caption `Selected: 14:00 · 3 leads` updating from `onIndexChange`.
- Below: tiny legend `Busiest hour: 11:00 · 8 leads` computed from data (or `—` when empty).
- This is the cursor-animation showcase: hover/drag scrubs the curve, readout rolls with the built-in spring animation.
- Empty: ribbon with all-zero data still renders (flat line) + caption "Waiting for the first lead"; or if no leads at all, show muted empty state instead of a flat chart.

### 10.4 Row 3 — Score mix · Pipeline · Top campaigns (three cards, equal or 4/4/4)

**Score mix card**:
- Eyebrow `LEAD QUALITY`, title `Score mix`.
- Recharts donut (`ScoreDonutChart`, ~200px) with center total (`12` / `leads`), segments Hot `#FF6B5E`, Warm `#FFB547`, Cold `#5FA8FF`, Unscored `#6F7C9E`; paddingAngle 3, cornerRadius 6, thin 2px black gaps. Hover segment brightens + tooltip `Hot · 4 leads · 33.3%`.
- Legend rows beneath: dot, label, count, percent (tabular). Rows link to Leads with `?score=...` (Unscored links to Leads unfiltered since API `score` param only accepts hot/warm/cold).
- When all leads are unscored (current backend reality), show the grey ring + honest hint: `Scoring rules not configured yet.` (See §14 A1.) Never fake hot/warm/cold percentages.

**Pipeline card**:
- Eyebrow `PIPELINE`, title `Lead status`.
- Five rows (New, Contacted, Qualified, Converted, Archived) each: status dot + label, count, and a slim 8px rounded progress track showing share of total (color per status), plus percent at right. Top line: `X% converted` with `BadgeCheck` chip.
- Rows link to `/dashboard/leads?status=<status>`.
- Empty: muted rows at 0 with helper `New leads land in “New”.`

**Top campaigns card**:
- Eyebrow `CAMPAIGNS`, title `Top campaigns`, header link `View all →` (`/dashboard/campaigns`).
- Ranked horizontal Recharts bar list: top 5 campaigns by lead count (campaigns with 0 leads hidden unless all are 0, then show top 5 by newest with 0 and an empty hint). Each bar: rank number `01`, campaign name truncated, bar in accent gradient, count at right. Hover shows tooltip with count + share. Clicking a bar navigates to `/dashboard/campaigns/:id`.
- Footer: `N campaigns · M leads captured`.

### 10.5 Row 4 — Live arrival feed (2/3 width) + Share & quick actions (1/3 width)

**Live arrival feed card** (the heart of the product):
- Header: eyebrow `REALTIME`, title `Live arrivals`, live pill (`● Live`), `View all leads →` link on right.
- List of the newest 6 leads (newest first), each row:
  - 38px rounded-12 avatar tile with initials (accent-tinted; deterministic tint from name hash), or `UserPlus` icon when name missing.
  - Name: `firstName + lastName` from `lead.data` (fallback: email, then `Unnamed lead`).
  - Meta line (13px muted): campaign name · program/course if present (from `data.courseOfStudy` or `data.program`).
  - Right cluster: score badge (if scored; if `null`, no badge or subtle `Unscored` dot), status pill, relative time (`just now`, `2m ago`, `1h ago`) updating every 30s.
  - Row hover: subtle white 4% wash; cursor pointer; **click opens the shared Lead detail drawer** over the page with full data + status/score read (drawer read-only fields in Overview; status editing arrives with Leads in Gate 3).
  - New lead via socket: row enters at top with `rise` + cyan glow flash fading over 1.6s; `just now` timestamp. If the user is scrolled down the feed, do not shift focus.
  - Empty (campaigns exist): centered `Inbox` lucide icon in a tinted chip, `No leads yet`, helper `Open the campaign form or share its QR code to see the first arrival here.` + button `Open form`.
  - Loading: 6 skeleton rows.
- Feed container scrolls internally after ~6 rows on desktop? No: show 6; "View all" handles the rest.

**Share card ("Active campaign")** — glass variant `glow` (cyan border):
- Eyebrow `SHARE`, title `Latest campaign`.
- Shows the newest campaign's name + created date. 
- QR code block: real QR rendered via `qrcode` (`toDataURL`) on a white rounded-20 tile (~148px) for scan reliability, centered; loading shimmer while generating.
- URL caption truncated (`/f/<id>` full URL) with copy icon-button.
- Action row: primary-ish glass button `Copy link` (`Copy` → toast `Link copied`), `Download PNG` (`Download` → downloads `qr-<campaign>-<id>.png`), `Open form` (`ExternalLink` → new tab). Link `All QR codes →` (`/dashboard/qr`).
- If no campaigns exist, this card is replaced by the onboarding card (or shows "No campaign yet" + `New campaign` CTA).
- This makes QR part of the Overview as requested, while the full QR library lives in `/dashboard/qr`.

**Below/inside share card (compact):** small text action list `Quick actions` — `New campaign`, `Open form`, `View leads`. Buttons must be real.

### 10.6 Responsive behaviour

- ≥1280: 12-col grid: KPI 4 × 3 cols; Row 2 = 8 + 4; Row 3 = 4 + 4 + 4; Row 4 = 8 + 4.
- 768–1279: KPI 2×2; Row 2 stacks (flow full width, ribbon full width but max 520px left-aligned); Row 3 = 2 cols with Top campaigns spanning full width; Row 4 stacks (feed, then share card).
- <768: single column; KPI 2 columns at ≥520, else 1; header actions become a 2-button row below title; charts 240px height; feed meta hides secondary details; ActivityRibbon `width={360}` capped at `max-w-full`.
- Touch: ActivityRibbon supports pointer drag (built-in); charts tooltips work on tap; all hit targets ≥ 40px.

### 10.7 Page states

| State | What the user sees |
|---|---|
| **First run — zero campaigns** | Header + a single wide onboarding glass card (not fake KPI zeros): 3-step strip `1 Create a campaign → 2 Share its QR → 3 Watch leads arrive live`, primary `Create your first campaign` button (opens create modal), secondary `Open admin guide` not included; Aurora visible. Once a campaign is created → normal layout with zeroed KPIs and empty chart states. |
| **Campaigns exist, zero leads** | Full Overview layout with honest zeros (`0`, `—`), empty chart states, Share card emphasized with `Waiting for first lead`, feed empty state. |
| **Loading (route)** | `apps/web/src/app/dashboard/loading.tsx`: header skeleton + 4 KPI glass skeletons + two chart glass skeletons (one tall, one square-ish) + feed skeleton rows, using `.skeleton` shimmer (Blissful Kids pattern). |
| **Loading (data)** | Shell renders, page area shows the same skeleton grid until campaigns+leads snapshot resolves. |
| **API error** | Inline glass error card with `TriangleAlert`, message from API, `Try again` button; retains last good data if available; toast for action errors. |
| **401/UNAUTHORIZED** | Token cleared → redirect `/login`. |
| **Socket disconnected** | Live pill switches to `Reconnecting…`/`Offline`; feed keeps REST data; on reconnect refetch snapshot + resume live; no error toast spam. |
| **High volume (>5,000 leads)** | Compute on the capped set and show a small info banner: `Showing overview for the most recent 5,000 leads.` (see §14). |

### 10.8 Why this structure

Top row answers "how are we doing?" in 3 seconds. Row 2 shows momentum over time (what changed) plus today's rhythm (when people arrive) with the liveliest interaction. Row 3 explains composition (quality, pipeline, which campaign works). Row 4 is the product's magic (leads appearing live) and its conversion loop (share the campaign QR). Every card is a doorway to a deeper page; nothing is decorative.

---

## 11. Design system deliverable (Gate 2, after Overview approval)

Once Overview is approved, extract and document in `DESIGN_SYSTEM.md`:

1. **Tokens** in `apps/web/src/app/globals.css` (`@theme` / `:root` custom properties): colours (§6.1), glass (§6.2), radii, spacing, typography utilities, motion easings/durations, shadows, z-layers, skeleton, rise, glass utilities.
2. **Primitives** (`apps/web/src/components/ui/`):
   - `GlassCard`, `GlassPanel`
   - `Button` (variants: primary gradient, glass, ghost, danger; sizes sm/md; loading state; icon support)
   - `IconButton`, `Badge`/`Pill` (semantic tones), `ScoreBadge`, `StatusPill`, `LivePill`
   - `PageHeader` (overline, title, subtitle, actions)
   - `StatCard`
   - `ChartCard` + `GlassTooltip` + `EmptyChart`
   - `SegmentedControl` (range toggles)
   - `Input`, `Select`, `Textarea`, `Checkbox` (glass fields)
   - `Modal`, `Drawer`, `ConfirmDialog`
   - `Toast` / `useToast`
   - `Skeleton`
   - `EmptyState`
   - `Avatar`, `Initials`
   - `Tabs`
   - `CopyButton`
   - `DataTable` patterns (sortable header, rows, pagination, bulk selection for Leads)
3. **Charts** (`apps/web/src/components/charts/`): all chart components in §9.2 + `ActivityRibbon`.
4. **Shell** (`apps/web/src/components/layout/`): `DashboardShell`, `Sidebar`, `Topbar`, `AuroraLayer`, `MobileDrawer`.
5. **Usage rules + do/don't gallery** in `DESIGN_SYSTEM.md`, with one example per primitive.

---

## 12. Remaining pages — locked requirements (designed in Gate 3, built on the Gate 2 system)

These are recorded now so no context is lost; detailed visual concepts come after Overview approval.

**Leads `/dashboard/leads`** — live table (new leads arrive at top via socket), columns: lead (name/email), campaign, program/course, score, status, created. Search (debounced → `GET /api/leads?search`), filters: campaign, score, status, date range (`from`/`to`), page size, pagination; server-driven via query params. Row click → Lead detail drawer (all submitted fields in schema order, campaign, timestamps, score, status — status update UI only if/when API supports it; see §14). Export `.xlsx` of full or filtered set (native export endpoint/flow per brief; must be real). Empty/loading/error states. Query params mirror URL (`?score=hot`) so Overview links land filtered.

**Campaigns `/dashboard/campaigns`** — grid/list of campaign glass cards with name, created date, lead count (from data), QR/open/copy quick actions, `New campaign` primary button. Create modal → `POST /api/campaigns` (name only; default 10-field schema). Delete allowed only when `leadCount === 0`; otherwise `409 CAMPAIGN_HAS_LEADS` → confirm dialog explains `N leads are attached; campaigns with leads can't be deleted.` Empty state → onboarding CTA.

**Campaign detail `/dashboard/campaigns/:id`** — breadcrumb `Campaigns / <name>`; rename (PATCH); QR panel (same QR component as Overview: download PNG, print sheet, copy link, open form); form editor for the 10-field schema + custom fields (PATCH `field_schema`; existing lead data untouched — show helper text); live preview of the public form as it will look; delete rules as above. Editing schema must never mutate stored lead values.

**Analytics `/dashboard/analytics`** — per brief §6.9: filters (date range: This month / This year / Last 12 months / All time / Custom; campaign: all or one) + live refresh badge; KPI row (total leads, leads this month/year, campaigns created total + in range, avg leads per campaign, hot lead share, conversion rate); charts: Leads over time (hero; Monthly last 12 / Yearly all years / Daily last 30 days), Campaign performance ranked bars + campaigns created over time, Score distribution donut, Status pipeline + conversion, Lead profile breakdowns (top countries, top courses, program split, level of education split; hide empties), Arrival pattern by weekday/hour. Read-only, computed only from lead + campaign data; no export, no scan/pageview/device/funnel/revenue metrics.

**QR Codes `/dashboard/qr`** — every campaign's QR in one gallery: real QR card per campaign (name + public URL), Download PNG, Print sheet (print-styled page/list), Copy link, Open form. Handles no campaigns (empty state).

**Login `/login`** — black + Aurora, centered glass card, brand tile, email + password glass inputs, submit with loading state, API error message from `error.message`, success → `/dashboard`.

---

## 13. Accessibility, responsiveness, performance

- **Contrast:** body text ≥ 4.5:1 against glass; KPI numbers and headings ≥ 3:1 large; never put accent-coloured body text on glass where it fails — use lighter accent inks (`#8FB2FF`, `#7BE8FF`, etc.).
- **Keyboard:** every nav item, button, card-link, tab, chart toggle, ribbon (built-in), drawer/modal is keyboard reachable; drawers/modals trap focus and close on Esc; visible `:focus-visible` cyan ring.
- **Semantics:** `<nav aria-label="Main">`, page `<main>`, headings h1→h2→h3, charts have text alternatives: `role="img"` + `aria-label` summary (e.g., "Leads over time, 14 days, 42 leads, peak 9 on 18 Dec") or a visible data summary; donut/legend values are real text.
- **Reduced motion:** respected everywhere (§8).
- **Touch targets:** ≥ 40×40px for icon buttons on mobile.
- **Performance:** Aurora is the only WebGL surface; glass blur limited to cards; chart components memoized; live updates batched per event; snapshot fetch parallelized; avoid layout thrash in feed; no blocking font network calls (local fonts, `display: swap`). Target 60fps interactions, Lighthouse a11y ≥ 95 on Overview.
- **Bundle:** Recharts, lucide-react only as named imports; no moment/dayjs (use `Intl` + small helpers); no heavy animation library.

---

## 14. Assumptions, open questions, and guardrails

**A1 — Lead scoring rules are not defined yet (flagged in the brief).** The backend stores every new lead with `score: null` and the leads API only filters `hot | warm | cold`. The UI must show "Unscored" honestly and must not fabricate hot/warm/cold values. Score badges, colors, donut segments and filters are built and ready for when scoring rules land. Overview's "Hot leads" KPI shows `0` with hint `Scoring not configured yet` while every lead is unscored.

**A2 — Status editing has no API yet.** `lead.status` defaults to `"new"`; there is no PATCH lead endpoint in the current API. Gates 1–3 therefore render status truthfully and do not offer status editing unless a lead-update endpoint is added (requires explicit approval; do not invent routes silently). "Conversion rate" will be 0% / `—` until such data exists via API/seeding.

**A3 — Seeds.** Existing seed/bootstrap is `npm run admin:create` (admin user) + migrations; there is no demo lead seed script in the repo. For verifying charts/live feed, use the real flow: create a campaign, submit leads through `POST /api/public/campaigns/:id/leads` (or the public form once built) and observe `lead:created`. Any temporary test data for screenshots must be created through the real API against the dev DB and noted as test data. Do not hard-code mock arrays into app source. (If the user wants a proper `db:seed` demo script, propose it and get approval.)

**A4 — Client-side aggregation for Overview/Analytics.** Existing `GET /api/leads` is paginated with max `pageSize=100`. Overview fetches all pages (cap 5,000) and aggregates client-side with pure functions. If real volume grows, propose a read-only server aggregate endpoint (e.g., `GET /api/overview` / `GET /api/analytics`) with approval; do not change API contracts unprompted.

**A5 — Auth storage.** JWT in `localStorage` (`lce.token`) is acceptable for this v1 single-admin, local-first dashboard. Note it in code comments; no refresh flow exists.

**A6 — Dark only.** No light theme in v1. No theme toggle (Blissful Kids has one; LCE does not).

**A7 — Dependencies to install in `apps/web`:** `recharts`, `lucide-react`, `clsx`, `tailwind-merge`, `class-variance-authority`, and (Gate 1/3) `qrcode` + `@types/qrcode`. No framer-motion (CSS motion is enough), no ApexCharts (Recharts is the decision).

**A8 — Git:** repo is now a git repository; do not commit unless asked. Reference repos under `opensrc/` and `glassmorphism-reference/` are read-only references (no code copied verbatim except React Bits `Aurora` and `ActivityRibbon`, which the user supplied for integration).

---

## 15. Definition of done — Overview (Gate 1)

- [ ] `/dashboard` reachable after real login; unauthenticated redirected to `/login`; sign out works.
- [ ] Shell matches §5.1 with 5 sidebar items (Leads/Campaigns/Analytics/QR have honest temporary placeholder pages until Gate 3) + admin email + sign out.
- [ ] Bottom green/blue Aurora visible behind every dashboard page, soft, animated, reduced-motion safe, non-blocking.
- [ ] Montserrat loaded locally; tokens applied; `.glass` cards match §6.2.
- [ ] 4 KPIs, lead-flow area chart (7/14/30 toggle), ActivityRibbon hourly scrubber, score donut, pipeline bars, top campaigns bars, live feed, latest-campaign QR share card — all wired to real API data.
- [ ] Socket `lead:created` live-prepends to feed and updates KPIs/charts without refetch; Live/Reconnecting/Offline pill works.
- [ ] New campaign modal works (`POST /api/campaigns`) and live-updates the Overview; Open form opens the real `/f/:id` URL; Copy link / Download PNG / QR render really.
- [ ] Loading skeleton, empty (zero campaigns + zero leads), API-error retry, 401 redirect states implemented.
- [ ] Responsive at 1440, 1024, 768, 390; keyboard + focus-visible + reduced motion verified.
- [ ] Icons are lucide-react; charts are Recharts; ActivityRibbon and Aurora are the supplied React Bits components (colour-adapted where noted).
- [ ] `npm run typecheck` and `npm run lint` pass for web.

---

## 16. Reference index (local paths)

| What | Path |
|---|---|
| Product brief | `product brief.md` |
| API + realtime contract | `README.md` |
| Shared Zod contracts & default 10-field schema | `packages/shared/src/index.ts` |
| API routes / socket | `apps/api/src/routes/*.ts`, `apps/api/src/realtime/socket.ts` |
| Montserrat fonts (OFL) | `Montserrat/Montserrat-VariableFont_wght.ttf`, `Montserrat/OFL.txt` |
| Glass card / tokens reference | `glassmorphism-reference/react-glass-ui/src/components/GlassCard/GlassCard.tsx`, `src/styles/globals.css`, `tailwind.config.js` |
| Loading skeleton + shimmer + chart tooltip reference | `/home/moses/projects/Blissful-kids/src/app/(shell)/loading.tsx`, `src/app/globals.css`, `src/components/charts/Charts.tsx`, `src/components/ui/primitives.tsx` |
| TailAdmin chart/dashboard grammar | `https://github.com/TailAdmin/free-nextjs-admin-dashboard` (visual reference only) |
| Existing web app | `apps/web/src/app/` (currently placeholder) |
| React Bits ActivityRibbon | Appendix A (below) |
| React Bits Aurora | Appendix B (below) |

---

## Appendix A — React Bits `ActivityRibbon` (TypeScript + Tailwind) — verbatim source supplied by user

Variant: TypeScript + Tailwind. Usage example, props, and full source as provided. See §9.5 for our integration and dark-glass colour adaptation.

### A.1 Usage example

```tsx
import ActivityRibbon from './ActivityRibbon';

const hourlyUsage = [4130, 2820, 3120, 4630, 7320, 5230, 4170, 3280, 6740, 5880, 6410, 8240].map(
  (value, hour) => ({ label: String(hour + 8).padStart(2, '0') + ':00', value })
);

<ActivityRibbon
  label="Token usage"
  unit="tokens"
  data={hourlyUsage}
  onIndexChange={(index, point) => console.log(point.label, point.value)}
/>
```

### A.2 Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| data | ActivityPoint[] | Sample data | A series of labels and non-negative numeric values, in display order. |
| label | string | "Token usage" | Heading and accessible name of the slider. |
| unit | string | "tokens" | Unit shown beside the number. |
| index | number | - | Selected sample when controlled. |
| defaultIndex | number | Last sample | Initial selection. |
| onIndexChange | (index: number, point: ActivityPoint) => void | - | Receives the selected index and data point as you scrub. |
| formatValue | (value: number) => string | English number format | Format the selected value for display and screen readers. |
| color | string | "#9280ff" | Color of the active curve, fill and scrubber. |
| width | number | 388 | Maximum chart card width in pixels. |
| height | number | 115 | Height of the plot in pixels. |
| strokeWidth | number | 2.25 | Weight of the line in pixels. |
| rounded | boolean | true | Smooth the curve between values without overshooting peaks. |
| showGrid | boolean | true | Display scale labels and grid lines. |
| showDelta | boolean | true | Compare the selected value with the preceding one. |
| showRange | boolean | true | Show reference labels on the horizontal axis. |
| className | string | "" | Class applied to the outer element. |

### A.3 Full component source

```tsx
'use client';
import {
  useState,
  useRef,
  useEffect,
  useLayoutEffect,
  useId,
  useMemo,
  type CSSProperties,
  type PointerEvent
} from 'react';

export type ActivityPoint = { label: string; value: number };
export interface ActivityRibbonProps {
  data?: ActivityPoint[];
  label?: string;
  unit?: string;
  index?: number;
  defaultIndex?: number;
  onIndexChange?: (index: number, point: ActivityPoint) => void;
  formatValue?: (value: number) => string;
  color?: string;
  width?: number;
  height?: number;
  strokeWidth?: number;
  showGrid?: boolean;
  showDelta?: boolean;
  rounded?: boolean;
  showRange?: boolean;
  className?: string;
}
const sample = [
  1840, 2120, 2590, 2110, 2160, 1370, 1720, 3310, 3940, 3580, 3020, 3120, 2840, 3430, 4860, 4570, 5440, 6170, 5820,
  6530, 5860, 4720, 3910, 4370, 4140, 3810, 4990, 5560, 6120, 5880, 7130, 7590, 8240, 7530, 7660, 6630, 5260, 5050,
  4720, 4860, 5490, 5300, 6530, 6670, 6220, 5170, 5580, 5910
].map((value, i) => ({ label: `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`, value }));
const format = new Intl.NumberFormat('en-US');
const clamp = (i: number, n: number) => Math.max(0, Math.min(n - 1, Math.round(i)));
function Readout({ text, index, measure }: { text: string; index: number; measure: string }) {
  const [roll, setRoll] = useState({
    from: { text, index },
    to: { text, index },
    direction: 1,
    position: 0,
    velocity: 0
  });
  const target = useRef({ text, index });
  const start = useRef(() => {});

  useLayoutEffect(() => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    const wheel = { from: target.current, to: target.current, direction: 1, position: 0, velocity: 0 };
    let frame = 0;
    let last = 0;
    function settle() {
      cancelAnimationFrame(frame);
      frame = 0;
      wheel.from = wheel.to = target.current;
      wheel.position = wheel.velocity = 0;
      setRoll({ ...wheel });
    }
    function tick(now: number) {
      const goal = target.current;
      const reverse = (goal.index - wheel.from.index) * wheel.direction < 0;
      const dest = goal.text === wheel.from.text ? 0 : goal.text === wheel.to.text ? 1 : reverse ? -1 : 2;
      const dt = Math.max(0, Math.min((now - last) / 1000, 0.05));
      last = now;
      const rate = dest === 2 || dest === -1 ? 18 : 27;
      const distance = wheel.position - dest;
      const slope = wheel.velocity + rate * distance;
      const decay = Math.exp(-rate * dt);
      wheel.position = dest + (distance + slope * dt) * decay;
      wheel.velocity = (wheel.velocity - rate * slope * dt) * decay;
      if (dest === 2 && wheel.position >= 1) {
        wheel.from = wheel.to;
        wheel.to = goal;
        wheel.position -= 1;
      } else if (dest === -1 && wheel.position <= 0) {
        wheel.to = wheel.from;
        wheel.from = goal;
        wheel.position += 1;
      }
      if ((dest === 0 && wheel.position < 0.002) || (dest === 1 && wheel.position > 0.998)) {
        settle();
        return;
      }
      setRoll({ ...wheel });
      frame = requestAnimationFrame(tick);
    }
    start.current = () => {
      const next = target.current;
      if (reduced.matches) {
        settle();
        return;
      }
      if (frame) {
        if (wheel.position < 0.03 && (next.index - wheel.from.index) * wheel.direction > 0) wheel.to = next;
        return;
      }
      if (next.text === wheel.from.text) {
        wheel.from = next;
        return;
      }
      wheel.direction = next.index >= wheel.from.index ? 1 : -1;
      wheel.to = next;
      last = performance.now();
      frame = requestAnimationFrame(tick);
    };
    reduced.addEventListener('change', settle);
    return () => {
      cancelAnimationFrame(frame);
      reduced.removeEventListener('change', settle);
    };
  }, []);
  useLayoutEffect(() => {
    target.current = { text, index };
    start.current();
  }, [text, index]);

  const before = Array.from(roll.from.text);
  const after = Array.from(roll.to.text);
  const aligned = before.length === after.length;
  const blur = Math.min(1.05, Math.abs(roll.velocity) * 0.072);
  const style = (offset: number) => {
    const y = (offset - roll.position) * roll.direction;
    return {
      transform: `translateY(${y * 84}%) scaleY(${1 - y * y * 0.15})`,
      opacity: Math.min(1, (1 - Math.abs(y)) * 2.5),
      filter: blur > 0.1 ? `blur(${blur.toFixed(2)}px)` : undefined
    };
  };
  return (
    <span
      className="text-[34px] leading-[40px] font-medium tracking-[-.055em] inline-grid whitespace-pre before:content-[attr(data-measure)] before:invisible before:[grid-area:1/1]"
      data-measure={measure}
    >
      <span className="flex [grid-area:1/1] -my-[4px] -mx-[6px] py-[4px] px-[6px] [mask-image:linear-gradient(to_bottom,transparent,#000_21%,#000_81%,transparent)]">
        {(aligned ? before : [roll.from.text]).map((char, i) => {
          const next = aligned ? after[i] : roll.to.text;
          return (
            <span className="relative" key={i}>
              {char === next ? (
                char
              ) : (
                <>
                  <span className="block" style={style(0)}>
                    {char}
                  </span>
                  <span
                    className="absolute top-0 left-0 before:content-[attr(data-in)]"
                    style={style(1)}
                    data-in={next}
                  />
                </>
              )}
            </span>
          );
        })}
      </span>
    </span>
  );
}

const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 });
function trace(data: ActivityPoint[], rounded: boolean) {
  const values = data.map(p => Math.max(0, p.value));
  const peak = values.reduce((max, v) => Math.max(v, max), 0) || 1;
  const order = 10 ** Math.floor(Math.log10(peak));
  const top = Math.ceil(peak / order) * order;
  const last = values.length - 1;
  const y = values.map(v => 100 - (v / top) * 100);
  const tangent = y.map((v, i) => {
    const left = v - y[i - 1],
      right = y[i + 1] - v;
    if (i === 0) return right;
    if (i === last) return left;
    return left * right > 0 ? (2 * left * right) / (left + right) : 0;
  });
  const step = 1000 / Math.max(1, last);
  const d = y
    .map((v, i) => {
      if (i === 0) return `M0 ${v}`;
      if (!rounded) return `L${i * step} ${v}`;
      return `C${(i - 2 / 3) * step} ${y[i - 1] + tangent[i - 1] / 3} ${(i - 1 / 3) * step} ${v - tangent[i] / 3} ${i * step} ${v}`;
    })
    .join('');
  const sampleY = (f: number) => {
    if (last < 1) return y[0] ?? 100;
    const i = Math.min(Math.floor(f * last), last - 1);
    const u = f * last - i;
    if (!rounded) return y[i] + (y[i + 1] - y[i]) * u;
    return y[i] + (y[i + 1] - y[i]) * u * u * (3 - 2 * u) + u * (1 - u) * ((1 - u) * tangent[i] - u * tangent[i + 1]);
  };
  return { d: last === 0 ? `M0 ${y[0]}H1000` : d, sampleY, top };
}

export default function ActivityRibbon({
  data = sample,
  label = 'Token usage',
  unit = 'tokens',
  index,
  defaultIndex,
  onIndexChange,
  formatValue = format.format,
  color = '#9280ff',
  width = 388,
  height = 115,
  strokeWidth = 2.25,
  rounded = true,
  showGrid = true,
  showDelta = true,
  showRange = true,
  className = ''
}: ActivityRibbonProps) {
  const n = data.length;
  const [cursor, setCursor] = useState(defaultIndex ?? Math.max(0, n - 1));
  const selected = clamp(index ?? cursor, n);
  const [engaged, setEngaged] = useState(false);

  const graphic = useMemo(() => trace(data, rounded), [data, rounded]);
  const measure = useMemo(
    () =>
      data.reduce((widest, p) => {
        const next = formatValue(p.value);
        return next.length > widest.length ? next : widest;
      }, ''),
    [data, formatValue]
  );
  const id = useId().replace(/:/g, '');
  const plot = useRef<HTMLDivElement>(null);
  const fraction = n > 1 ? selected / (n - 1) : 0.5;
  const progress = useRef(fraction);
  const layoutLabels = useRef<(fraction: number) => void>(() => {});
  useEffect(() => {
    const el = plot.current;
    const stamp = el?.querySelector<HTMLElement>('[data-stamp]');
    if (!el || !stamp || !showRange) return;
    const ticks = Array.from(el.querySelectorAll<HTMLElement>('[data-tick]'));
    const resize = () => {
      const width = el.clientWidth,
        half = stamp.offsetWidth / 2;
      const boxes = ticks.map(tick => {
        const left = Number(tick.dataset.tick) * (width - tick.offsetWidth);
        return { tick, left, right: left + tick.offsetWidth };
      });
      layoutLabels.current = f => {
        const x = Math.min(width - 12, Math.max(12, width * f));
        for (const { tick, left, right } of boxes) {
          const gap = Math.max(left - x, x - right) - half;
          tick.style.opacity = String(Math.max(0, Math.min(1, (gap - 4) / 12)));
        }
      };
      layoutLabels.current(progress.current);
    };
    const observer = new ResizeObserver(resize);
    [el, stamp, ...ticks].forEach(target => observer.observe(target));
    resize();
    return () => {
      observer.disconnect();
      layoutLabels.current = () => {};
    };
  }, [n, showRange]);
  useEffect(() => {
    const el = plot.current;
    if (!el) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const from = progress.current;
    const duration = still ? 0 : Math.min(260, 80 + Math.abs(from - fraction) * 350);
    let frame = 0;
    const start = performance.now();
    function draw(now: number) {
      const t = duration ? Math.max(0, Math.min(1, (now - start) / duration)) : 1;
      const f = fraction + (from - fraction) * (1 - t) ** 3;
      progress.current = f;
      layoutLabels.current(f);
      el?.style.setProperty('--ac-x', `${f * 100}%`);
      el?.style.setProperty('--ac-y', `${graphic.sampleY(f)}%`);
      if (t < 1 && from !== fraction) frame = requestAnimationFrame(draw);
    }
    draw(start);
    return () => cancelAnimationFrame(frame);
  }, [fraction, graphic]);
  const current = data[selected];

  if (!current) return null;
  const choose = (i: number) => {
    const next = clamp(i, n);
    if (selected === next) return;
    if (index === undefined) setCursor(next);
    onIndexChange?.(next, data[next]);
  };
  const point = (e: PointerEvent<HTMLDivElement>) => {
    const bounds = e.currentTarget.getBoundingClientRect();
    if (bounds.width) choose(((n - 1) * (e.clientX - bounds.left)) / bounds.width);
  };
  const value = formatValue(current.value);

  const prev = data[selected - 1]?.value;
  const delta = prev > 0 ? ((current.value - prev) / prev) * 100 : null;
  const scale = [graphic.top, graphic.top / 2, 0];
  const labels = [...new Set([0, Math.floor(n / 2), n - 1])];
  return (
    <div
      className={`[--ac-muted:light-dark(#686871,#a5a5af)] [--ac-base:light-dark(#fff,#19191b)] text-[color:light-dark(#171719,#fafafa)] bg-[var(--ac-base)] shadow-[0_0_0_1px_light-dark(#16161c12,transparent),0_4px_16px_light-dark(#1212200c,transparent)] max-w-full pt-[20px] px-[22px] pb-[18px] rounded-[24px] text-[14px] leading-[20px] tracking-[-.02em] tabular-nums select-none ${className}`}
      style={
        {
          width,
          '--ac-ink': color,
          '--ac-x': `${fraction * 100}%`,
          '--ac-y': `${graphic.sampleY(fraction)}%`
        } as CSSProperties
      }
    >
      <div className="flex items-center justify-between gap-[12px]">
        <span className="flex items-center gap-[8px] text-[13px] font-medium leading-[22px] [&>svg]:text-[color:var(--ac-muted)]">
          <svg
            width="16"
            height="16"
            viewBox="0 0 16 16"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M2 12V9m4 3V4m4 8V7m4 5V2" />
          </svg>
          {label}
        </span>
        {showDelta && delta !== null && (
          <span
            className="inline-flex items-center gap-[5px] font-medium py-[3px] px-[8px] rounded-[8px] text-[12px] leading-[16px] tracking-[-.01em] text-[color:light-dark(#bf373a,#ff9093)] bg-[color-mix(in_srgb,currentColor_10%,transparent)] data-[up=true]:text-[color:light-dark(#07784e,#64d6a5)]"
            data-up={delta >= 0}
            title={`${delta.toFixed(1)}% from the previous sample`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 16 16"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.65"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
              style={{ transform: delta < 0 ? 'scaleY(-1)' : undefined }}
            >
              <path d={delta === 0 ? 'M2 8h12' : 'M1.5 11.5 6 7l3 3 5.5-6M10 4h4.5v4.5'} />
            </svg>
            {delta > 0 ? '+' : ''}
            {delta.toFixed(1)}%
          </span>
        )}
      </div>
      <div className="flex items-baseline gap-[8px] mt-[6px] mb-[22px] flex-wrap" aria-hidden="true">
        <Readout index={selected} text={value} measure={measure} />
        {unit && <span className="text-[color:var(--ac-muted)] text-[13px]">{unit}</span>}
      </div>
      <div className="flex gap-[13px] mb-[35px] text-[11px] leading-[14px] tracking-[-.01em]">
        <div
          role="slider"
          aria-label={label}
          aria-valuetext={`${current.label}, ${value} ${unit}`}
          aria-valuenow={selected}
          aria-valuemin={0}
          aria-valuemax={n - 1}
          tabIndex={0}
          className="group relative flex-1 min-w-0 touch-pan-y cursor-crosshair [-webkit-tap-highlight-color:transparent] rounded-[4px] focus-visible:[outline:1px_solid_#8889] outline-offset-[5px]"
          style={{ height }}
          ref={plot}
          data-engaged={engaged}
          onKeyDown={e => {
            const page = Math.max(1, Math.floor(n / 10));
            const map: Record<string, number> = {
              ArrowLeft: selected - 1,
              ArrowDown: selected - 1,
              ArrowUp: selected + 1,
              ArrowRight: selected + 1,
              Home: 0,
              End: n - 1,
              PageUp: selected + page,
              PageDown: selected - page
            };
            if (Object.prototype.hasOwnProperty.call(map, e.key)) {
              e.preventDefault();
              choose(map[e.key]);
            }
          }}
          onPointerEnter={e => {
            if (e.pointerType === 'mouse') setEngaged(true);
          }}
          onPointerMove={e => {
            if (e.pointerType === 'mouse' || e.currentTarget.hasPointerCapture(e.pointerId)) point(e);
          }}
          onPointerDown={e => {
            if (!e.isPrimary || e.button !== 0) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            e.currentTarget.focus({ preventScroll: true });
            setEngaged(true);
            point(e);
          }}
          onPointerLeave={e => {
            if (!e.currentTarget.hasPointerCapture(e.pointerId)) setEngaged(false);
          }}
          onLostPointerCapture={e => {
            if (e.pointerType !== 'mouse' || !e.currentTarget.matches(':hover')) setEngaged(false);
          }}
          onFocus={e => {
            if (e.currentTarget.matches(':focus-visible')) setEngaged(true);
          }}
          onBlur={() => setEngaged(false)}
        >
          {showGrid &&
            scale.map((v, i) => (
              <span
                aria-hidden="true"
                key={i}
                className="absolute inset-x-0 h-px opacity-[.13] bg-[repeating-linear-gradient(90deg,currentColor_0_3px,transparent_3px_7px)]"
                style={{ top: `${i * 50}%` }}
              />
            ))}
          <svg
            aria-hidden="true"
            className="absolute inset-0 size-full block overflow-visible pointer-events-none"
            viewBox="0 0 1000 100"
            preserveAspectRatio="none"
            fill="none"
          >
            <defs>
              <linearGradient id={id} x1="0" x2="0" y1="0" y2="100" gradientUnits="userSpaceOnUse">
                <stop stopColor="var(--ac-ink)" stopOpacity=".4" />
                <stop offset="1" stopColor="var(--ac-ink)" stopOpacity=".015" />
              </linearGradient>
            </defs>
            <path
              d={graphic.d}
              vectorEffect="non-scaling-stroke"
              stroke="currentColor"
              opacity=".23"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <g style={{ clipPath: 'inset(-10% calc(100% - var(--ac-x)) -10% -1%)' }}>
              <path d={graphic.d + 'L1000 100H0Z'} fill={`url(#${id})`} />
              <path
                d={graphic.d}
                vectorEffect="non-scaling-stroke"
                stroke="var(--ac-ink)"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </svg>
          <div
            className="absolute -top-[5px] -bottom-[6px] left-[var(--ac-x)] w-px -translate-x-1/2 bg-[linear-gradient(transparent,var(--ac-ink)_32%,var(--ac-ink)_68%,transparent)] opacity-[.64] pointer-events-none"
            aria-hidden="true"
          />
          <div
            className="absolute left-[var(--ac-x)] top-[var(--ac-y)] -translate-1/2 size-[10px] rounded-full bg-[var(--ac-ink)] shadow-[0_0_0_2px_var(--ac-base),0_0_0_6px_color-mix(in_srgb,var(--ac-ink)_18%,transparent)] pointer-events-none motion-safe:[transition:width_.18s_ease-out,height_.18s_ease-out] motion-safe:group-data-[engaged=true]:size-[12px]"
            aria-hidden="true"
          />
          {showRange &&
            labels.map(i => {
              const at = n === 1 ? 0.5 : i / (n - 1);
              return (
                <span
                  aria-hidden="true"
                  data-tick={at}
                  className="absolute top-[calc(100%+13px)] py-[4px] truncate pointer-events-none text-[color:var(--ac-muted)] max-w-[26%]"
                  key={i}
                  style={{ left: `${at * 100}%`, transform: `translateX(-${at * 100}%)`, opacity: 0 }}
                >
                  {data[i].label}
                </span>
              );
            })}
          <span
            data-stamp=""
            className="absolute top-[calc(100%+13px)] py-[4px] truncate pointer-events-none left-[clamp(12px,var(--ac-x),100%_-_12px)] -translate-x-1/2 text-[color:var(--ac-base)] bg-[light-dark(#18181b,#f0f0f1)] rounded-[7px] min-w-[49px] max-w-[42%] px-[7px] text-center font-[550]"
            aria-hidden="true"
          >
            {current.label}
          </span>
        </div>
        {showGrid && (
          <div
            className="flex flex-col justify-between text-end text-[color:var(--ac-muted)] -my-[7px]"
            aria-hidden="true"
          >
            {scale.map((v, i) => (
              <span key={i}>{compact.format(v)}</span>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
```

---

## Appendix B — React Bits `Aurora` (TypeScript + Tailwind) — verbatim source supplied by user

Variant: TypeScript + Tailwind. Usage example, props, and full source as provided. See §7 for our fixed configuration.

### B.1 Usage example

```tsx
import Aurora from './Aurora';

<div style={{ width: '100%', height: '600px', position: 'relative' }}>
  <Aurora
    colorStops={['#5227FF', '#7cff67', '#5227FF']}
    amplitude={1}
    blend={0.5}
    height={0.45}
    speed={1}
    glow={0.6}
  />
</div>
```

### B.2 Props

| Prop | Type | Default | Description |
|------|------|---------|-------------|
| colorStops | string[] | ['#5227FF', '#7cff67', '#5227FF'] | Two to five colors that blend across the aurora from left to right. |
| amplitude | number | 1 | How tall the waves along the edge are. |
| blend | number | 0.5 | How softly the edge fades out, from 0 to 1. |
| height | number | 0.45 | How far the aurora reaches into the container, from 0 to 1. |
| speed | number | 1 | Speed of the flowing motion. |
| scale | number | 1 | Size of the waves. Lower values make broader, calmer shapes. |
| glow | number | 0.6 | How far the light spills softly past the edge. |
| brightness | number | 1 | Overall brightness of the light. |
| layers | number | 1 | Number of curtains, from 1 to 3. Extra ones glow fainter behind for depth. |
| direction | 'top' | 'bottom' | 'top' | Whether the aurora hangs from the top or rises from the bottom. |
| mouseInteraction | boolean | true | The light gently reaches toward the cursor. |
| intro | boolean | true | Fades the aurora in as it unfurls on mount. |
| opacity | number | 1 | Opacity of the whole effect. |
| lightMode | boolean | false | Draws the aurora as soft pastel light for white backgrounds. |
| time | number | - | Drives the animation from your own clock, for example scroll progress, instead of real time. |
| paused | boolean | false | Freezes the animation. |
| dpr | number | auto | Maximum device pixel ratio, capped at 2. |
| className | string | '' | Extra class names for the container. |
| style | CSSProperties | - | Inline styles for the container. |

### B.3 Full component source

```tsx
'use client';

import { useEffect, useRef, type CSSProperties } from 'react';

export interface AuroraProps {
  colorStops?: string[];
  amplitude?: number;
  blend?: number;
  speed?: number;
  time?: number;
  height?: number;
  scale?: number;
  glow?: number;
  brightness?: number;
  layers?: number;
  direction?: 'top' | 'bottom';
  mouseInteraction?: boolean;
  intro?: boolean;
  opacity?: number;
  lightMode?: boolean;
  paused?: boolean;
  dpr?: number;
  className?: string;
  style?: CSSProperties;
}

type Settings = {
  stops: string[];
  amplitude: number;
  blend: number;
  speed: number;
  time?: number;
  height: number;
  scale: number;
  glow: number;
  brightness: number;
  layers: number;
  flip: number;
  mouseInteraction: boolean;
  intro: boolean;
  opacity: number;
  lightMode: boolean;
  paused: boolean;
  dpr?: number;
};

type Program = { program: WebGLProgram; uniforms: Record<string, WebGLUniformLocation | null> };

const MAX_STOPS = 5;
const MAX_LAYERS = 3;
const INTRO_SECONDS = 2.4;

const VERTEX = `#version 300 es
in vec2 aPosition;
void main() {
  gl_Position = vec4(aPosition, 0.0, 1.0);
}`;

const FRAGMENT = `#version 300 es
precision highp float;
precision highp int;
uniform vec2 uResolution;
uniform float uTime;
uniform vec3 uStops[${MAX_STOPS}];
uniform int uStopCount;
uniform float uAmplitude;
uniform float uBlend;
uniform float uHeight;
uniform float uScale;
uniform float uGlow;
uniform float uBrightness;
uniform int uLayers;
uniform float uFlip;
uniform vec3 uPointer;
uniform float uReveal;
uniform float uOpacity;
uniform float uLightMode;
out vec4 outColor;

vec3 permute(vec3 x) {
  return mod(((x * 34.0) + 1.0) * x, 289.0);
}

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float smootherstep(float edge0, float edge1, float x) {
  float t = clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
  return t * t * t * (t * (t * 6.0 - 15.0) + 10.0);
}

vec3 oklabToLinear(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l;
  m = m * m * m;
  s = s * s * s;
  return vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  );
}

vec3 toSrgb(vec3 c) {
  c = clamp(c, 0.0, 1.0);
  return mix(c * 12.92, 1.055 * pow(c, vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
}

vec3 ramp(float t) {
  float x = clamp(t, 0.0, 1.0) * float(uStopCount - 1);
  int i = int(min(floor(x), float(uStopCount - 2)));
  float f = x - float(i);
  f = f * f * (3.0 - 2.0 * f);
  vec3 lch = mix(uStops[i], uStops[i + 1], f);
  lch.x = mix(lch.x, min(lch.x, 0.7), uLightMode);
  return toSrgb(oklabToLinear(vec3(lch.x, lch.y * cos(lch.z), lch.y * sin(lch.z))));
}

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

void main() {
  vec2 frag = gl_FragCoord.xy;
  float y = 1.0 - frag.y / uResolution.y;
  y = mix(y, 1.0 - y, uFlip);
  float u = frag.x / uResolution.x;
  float X = (frag.x - uResolution.x * 0.5) / uResolution.y;
  float t = uTime;
  float reach = uPointer.z * exp(-pow((X - uPointer.x) / 0.38, 2.0));

  vec3 glow = vec3(0.0);
  float cover = 0.0;
  for (int k = 0; k < ${MAX_LAYERS}; k++) {
    if (k >= uLayers) break;
    float layer = float(k);
    float seed = layer * 13.7;
    float pace = t * (1.0 - layer * 0.18);
    float warp = snoise(vec2(X * 0.45 * uScale + pace * 0.02 + seed, pace * 0.05 + seed));
    float wave = snoise(vec2(X * 0.75 * uScale + warp * 0.35 - pace * 0.03 + seed, pace * 0.07 - seed)) * 0.72
      + snoise(vec2(X * 1.6 * uScale + warp * 0.5 + pace * 0.04 - seed, pace * 0.1 + seed * 0.5)) * 0.28;
    float hem = uHeight + layer * 0.07 + wave * 0.15 * uAmplitude;
    hem += reach * 0.08 * (layer < 0.5 ? 1.0 : 0.4);
    hem = mix(-0.25, hem, uReveal);

    float soft = (0.04 + uBlend * 0.16) * (1.0 + layer * 0.9);
    float rise = hem - y;
    float low = -soft - uGlow * 0.14;
    float high = 0.26 + soft * 0.6;
    float body = pow(smootherstep(low, high, rise), 1.5 + uGlow * 0.6);
    float lobes = 0.86 + 0.14 * snoise(vec2(X * 0.9 * uScale - pace * 0.025 + seed, y * 0.3 + pace * 0.04));
    float alpha = body * lobes * (layer < 0.5 ? 1.0 : 0.32 / layer);
    alpha = clamp(alpha * (1.0 + reach * 0.25 * smootherstep(0.9, 0.0, abs(y - hem))), 0.0, 1.0);

    vec3 tint = ramp(u + 0.05 * sin(pace * 0.08 + layer * 2.3) + layer * 0.1 + max(rise, 0.0) * 0.05);
    glow = 1.0 - (1.0 - glow) * (1.0 - tint * alpha);
    cover = 1.0 - (1.0 - cover) * (1.0 - alpha);
  }

  float fade = smootherstep(0.0, 0.7, uReveal) * uOpacity;
  float strength = clamp(uBrightness, 0.0, 2.0);
  glow *= fade * min(strength, 1.0);
  cover *= fade * min(strength, 1.0);
  glow = 1.0 - pow(1.0 - glow, vec3(max(strength, 1.0)));
  float dither = (hash(frag) - 0.5) / 255.0;

  if (uLightMode > 0.5) {
    vec3 tint = cover > 0.0001 ? glow / cover : vec3(0.0);
    cover *= smootherstep(0.0, 0.25, cover);
    float alpha = cover * 0.7;
    outColor = vec4(tint * alpha + dither, clamp(alpha + dither, 0.0, 1.0));
    return;
  }
  outColor = vec4(glow + dither, clamp(cover + dither, 0.0, 1.0));
}`;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

const toOklch = (rgb: number[]): number[] => {
  const [r, g, b] = rgb.map(c => (c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4)));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const lab = [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
  ];
  return [lab[0], Math.hypot(lab[1], lab[2]), Math.atan2(lab[2], lab[1])];
};

const unwrapHues = (stops: number[][]): number[][] => {
  const known = stops.findIndex(stop => stop[1] > 0.02);
  const anchor = known === -1 ? 0 : stops[known][2];
  let previous = anchor;
  return stops.map(stop => {
    let hue = stop[1] > 0.02 ? stop[2] : previous;
    while (hue - previous > Math.PI) hue -= Math.PI * 2;
    while (hue - previous < -Math.PI) hue += Math.PI * 2;
    previous = hue;
    return [stop[0], stop[1], hue];
  });
};

const compile = (gl: WebGL2RenderingContext, type: number, source: string) => {
  const shader = gl.createShader(type);
  if (!shader) return null;
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader;
  gl.deleteShader(shader);
  return null;
};

const link = (gl: WebGL2RenderingContext): Program | null => {
  const vertex = compile(gl, gl.VERTEX_SHADER, VERTEX);
  const fragment = compile(gl, gl.FRAGMENT_SHADER, FRAGMENT);
  const program = gl.createProgram();
  if (!vertex || !fragment || !program) return null;
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.bindAttribLocation(program, 0, 'aPosition');
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program);
    return null;
  }
  const uniforms: Record<string, WebGLUniformLocation | null> = {};
  const count = gl.getProgramParameter(program, gl.ACTIVE_UNIFORMS);
  for (let i = 0; i < count; i++) {
    const info = gl.getActiveUniform(program, i);
    if (info) uniforms[info.name.replace('[0]', '')] = gl.getUniformLocation(program, info.name);
  }
  return { program, uniforms };
};

const Aurora = ({
  colorStops = ['#5227FF', '#7cff67', '#5227FF'],
  amplitude = 1,
  blend = 0.5,
  speed = 1,
  time,
  height = 0.45,
  scale = 1,
  glow = 0.6,
  brightness = 1,
  layers = 1,
  direction = 'top',
  mouseInteraction = true,
  intro = true,
  opacity = 1,
  lightMode = false,
  paused = false,
  dpr,
  className = '',
  style
}: AuroraProps) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const wakeRef = useRef<(() => void) | null>(null);
  const stops = (Array.isArray(colorStops) ? colorStops : []).filter(Boolean).map(String).slice(0, MAX_STOPS);
  const settings: Settings = {
    stops: stops.length >= 2 ? stops : stops.length === 1 ? [stops[0], stops[0]] : ['#5227FF', '#7cff67'],
    amplitude: Math.max(0, amplitude),
    blend: clamp(blend, 0, 1),
    speed,
    time,
    height: clamp(height, 0, 1),
    scale: Math.max(0.1, scale),
    glow: Math.max(0, glow),
    brightness: Math.max(0, brightness),
    layers: clamp(Math.round(layers), 1, MAX_LAYERS),
    flip: direction === 'bottom' ? 1 : 0,
    mouseInteraction,
    intro,
    opacity: clamp(opacity, 0, 1),
    lightMode,
    paused,
    dpr
  };
  const settingsRef = useRef(settings);
  settingsRef.current = settings;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    const gl = canvas?.getContext('webgl2', {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
      stencil: false
    });
    if (!container || !canvas || !gl) return undefined;

    const program = link(gl);
    if (!program) return undefined;
    const u = program.uniforms;

    const buffer = gl.createBuffer();
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);

    const probe = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false;
    const cache = new Map<string, number[]>();
    const parse = (value: string): number[] => {
      const cached = cache.get(value);
      if (cached) return cached;
      let rgb = [1, 1, 1];
      if (probe) {
        probe.clearRect(0, 0, 1, 1);
        probe.fillStyle = '#ffffff';
        probe.fillStyle = value;
        probe.fillRect(0, 0, 1, 1);
        const [r, g, b] = probe.getImageData(0, 0, 1, 1).data;
        rgb = [r / 255, g / 255, b / 255];
      }
      cache.set(value, rgb);
      return rgb;
    };
    const palette = new Float32Array(MAX_STOPS * 3);

    const view = { width: 1, height: 1 };
    const pointer = { x: 0, y: 0, inside: false };
    const state = {
      clock: 0,
      px: 0,
      py: 0.5,
      reach: 0,
      reveal: settingsRef.current.intro && !reduce ? 0 : 1
    };
    let raf = 0;
    let last = 0;
    let visible = true;

    const render = () => {
      const s = settingsRef.current;
      unwrapHues(s.stops.map(value => toOklch(parse(value)))).forEach((stop, index) => palette.set(stop, index * 3));
      const reveal = state.reveal;
      gl.viewport(0, 0, canvas.width, canvas.height);
      gl.useProgram(program.program);
      gl.bindVertexArray(vao);
      gl.uniform2f(u.uResolution, canvas.width, canvas.height);
      gl.uniform1f(u.uTime, s.time !== undefined ? s.time * s.speed * 0.1 : state.clock);
      gl.uniform3fv(u.uStops, palette);
      gl.uniform1i(u.uStopCount, s.stops.length);
      gl.uniform1f(u.uAmplitude, s.amplitude);
      gl.uniform1f(u.uBlend, s.blend);
      gl.uniform1f(u.uHeight, s.height);
      gl.uniform1f(u.uScale, s.scale);
      gl.uniform1f(u.uGlow, s.glow);
      gl.uniform1f(u.uBrightness, s.brightness);
      gl.uniform1i(u.uLayers, s.layers);
      gl.uniform1f(u.uFlip, s.flip);
      gl.uniform3f(u.uPointer, state.px, state.py, state.reach);
      gl.uniform1f(u.uReveal, 1 - Math.pow(1 - reveal, 3));
      gl.uniform1f(u.uOpacity, s.opacity);
      gl.uniform1f(u.uLightMode, s.lightMode ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };

    const frame = (now: number) => {
      raf = 0;
      if (!visible || document.hidden) return;
      const s = settingsRef.current;
      const dt = last ? clamp((now - last) / 1000, 0.0005, 0.05) : 1 / 60;
      last = now;
      if (s.paused) {
        state.reveal = 1;
        render();
        last = 0;
        return;
      }
      const motion = reduce ? 0 : 1;
      state.clock += dt * s.speed * motion;
      const engaged = s.mouseInteraction && pointer.inside && !reduce;
      const follow = 1 - Math.exp(-dt / 0.6);
      if (engaged) {
        const tx = (pointer.x - view.width / 2) / view.height;
        const ty = s.flip ? 1 - pointer.y / view.height : pointer.y / view.height;
        state.px += (tx - state.px) * follow;
        state.py += (ty - state.py) * follow;
      }
      state.reach += ((engaged ? 1 : 0) - state.reach) * (1 - Math.exp(-dt / (engaged ? 0.9 : 1.4)));
      if (!s.intro || reduce) state.reveal = 1;
      else if (state.reveal < 1) state.reveal = Math.min(1, state.reveal + dt / INTRO_SECONDS);
      render();
      raf = requestAnimationFrame(frame);
    };

    const wake = () => {
      if (!raf && visible && !document.hidden) raf = requestAnimationFrame(frame);
    };

    const resize = () => {
      const s = settingsRef.current;
      const width = Math.max(1, container.clientWidth);
      const height = Math.max(1, container.clientHeight);
      const ratio = Math.min(s.dpr || window.devicePixelRatio || 1, 2);
      view.width = width;
      view.height = height;
      canvas.width = Math.max(1, Math.round(width * ratio));
      canvas.height = Math.max(1, Math.round(height * ratio));
      render();
      wake();
    };

    const onPointerMove = (event: PointerEvent) => {
      const rect = container.getBoundingClientRect();
      pointer.x = event.clientX - rect.left;
      pointer.y = event.clientX - rect.top;
      const wasInside = pointer.inside;
      pointer.inside = pointer.x >= 0 && pointer.y >= 0 && pointer.x <= rect.width && pointer.y <= rect.height;
      if (pointer.inside && !wasInside) {
        const s = settingsRef.current;
        state.px = (pointer.x - rect.width / 2) / Math.max(1, rect.height);
        state.py = s.flip ? 1 - pointer.y / Math.max(1, rect.height) : pointer.y / Math.max(1, rect.height);
      }
      if (!settingsRef.current.paused) wake();
    };

    const onPointerUp = (event: PointerEvent) => {
      if (event.pointerType !== 'mouse') pointer.inside = false;
    };

    const onPointerLeave = () => {
      pointer.inside = false;
    };

    const onVisibility = () => {
      last = 0;
      wake();
    };

    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    const intersection = new IntersectionObserver(entries => {
      visible = entries.some(entry => entry.isIntersecting);
      if (visible) {
        last = 0;
        wake();
      }
    });
    intersection.observe(container);
    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerMove, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerUp, { passive: true });
    document.documentElement.addEventListener('pointerleave', onPointerLeave);
    document.addEventListener('visibilitychange', onVisibility);
    resize();

    let lastDpr = settingsRef.current.dpr;
    wakeRef.current = () => {
      const s = settingsRef.current;
      if (s.dpr !== lastDpr) {
        lastDpr = s.dpr;
        resize();
        return;
      }
      if (!raf) render();
      wake();
    };

    return () => {
      cancelAnimationFrame(raf);
      wakeRef.current = null;
      resizeObserver.disconnect();
      intersection.disconnect();
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerUp);
      document.documentElement.removeEventListener('pointerleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibility);
      gl.deleteProgram(program.program);
      gl.deleteBuffer(buffer);
      gl.deleteVertexArray(vao);
      if (!canvas.isConnected) gl.getExtension('WEBGL_lose_context')?.loseContext();
    };
  }, []);

  useEffect(() => {
    wakeRef.current?.();
  });

  return (
    <div
      ref={containerRef}
      className={['relative h-full w-full overflow-hidden', className].filter(Boolean).join(' ')}
      style={style}
    >
      <canvas ref={canvasRef} className="absolute inset-0 block h-full w-full" aria-hidden="true" />
    </div>
  );
};

export default Aurora;
```
