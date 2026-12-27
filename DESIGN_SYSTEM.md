# Lead Capture Engine — Design System

Version 2.0 · Current workspace implementation · Reference specs: `design-master-spec.md` §6, §8–§11, §13, `CAMPAIGN_MASTER_SPEC.md`, `ANALYTICS_MASTER_SPEC.md`, `QR_CODES_MASTER_SPEC.md`, `OFFLINE_SYNC_MASTER_SPEC.md`

This document describes the **Midnight Aurora** design system as implemented in the Lead Capture Engine workspace. It covers the tokens, primitives, chart components, shell, public form, workspace patterns, accessibility rules and usage guardrails. Every component is built from the real API/DB/Socket.IO contracts; the design system never introduces mock data, decorative controls or dead links.

## Documentation map

| Document | Role |
| --- | --- |
| `README.md` | Current system state: setup, routes, API contracts, data model, tests |
| `PLAN.md` | Build-order status against the 7-day master plan and remaining work |
| `DESIGN_SYSTEM.md` (this file) | Implemented UI system, public form exception, workspace and state patterns |
| `CAMPAIGN_MASTER_SPEC.md` | Reference spec for Campaigns and Campaign detail |
| `ANALYTICS_MASTER_SPEC.md` | Reference spec for Analytics |
| `QR_CODES_MASTER_SPEC.md` | Reference spec for QR Codes and the public form |
| `OFFLINE_SYNC_MASTER_SPEC.md` | Reference spec for offline outbox, IndexedDB cache, PWA and sync |
| `design-master-spec.md` | Original visual direction and route/component reference |

`README.md`, `PLAN.md` and this file describe what the repository currently implements. The `*_MASTER_SPEC.md` files and `design-master-spec.md` are reference specs; where they conflict with code, the implementation and `README.md` win.

---

## 1. Principles

1. **Dark admin, one visual voice.** The admin shell is dark only: near-black foundation (`#04060b`), frosted glass surfaces, restrained blue/cyan accents and a green/cyan Aurora rising from the bottom of the viewport. There is no admin light theme or theme toggle. The public capture page is the sole deliberate exception: a white `.public-card` inside the dark Aurora shell, styled with local `--pub-*` tokens.
2. **Glass is structure, not decoration.** The outer glass card carries blur, a hairline border, an inner top highlight and a soft depth shadow. Nested content uses non-blurred `GlassPanel` insets so blur is never stacked beyond two layers.
3. **Data is the hero.** Numbers use tabular figures, labels stay muted, and colour is reserved for meaning (score, status, deltas, connection state). Cards never display invented values.
4. **One dashboard type family.** Montserrat is self-hosted from `apps/web/src/app/fonts` via `next/font/local` → `--font-montserrat`. No Google Fonts network requests. The public `.public-page` uses a local system sans stack (`ui-sans-serif`, `system-ui`, `-apple-system`, `Segoe UI`, `Roboto`, `Helvetica Neue`, `Arial`, `sans-serif`) for fast, familiar form inputs.
5. **Motion explains state.** Short 120–320 ms admin transitions with `cubic-bezier(0.22, 1, 0.36, 1)`; `.rise` entrance stagger at 50–60 ms per card; live arrivals flash once for 1.6 s. The public card rises once (460 ms) and the success Lottie is reduced-motion aware. Reduced motion is respected globally.
6. **Real icons only.** Named `lucide-react` imports. No emoji, no hand-drawn SVG icon paths. The brand tile uses `ScanLine` as the placeholder glyph.
7. **Primary action is pure white on admin surfaces.** `.btn-primary` is a flat pure-white button with black text — no gradient. Accent gradients are reserved for the brand tile, active nav bar/rail, chart fills and selected segmented states. The public card's primary submit/action buttons use its local blue→cyan gradient with white text so they read correctly on white.
8. **Accessible by default.** Visible cyan focus ring, semantic landmarks, chart `role="img"` summaries, focus-trapped overlays and ≥ 40 px touch targets. Public success moves focus to the confirmation heading; print output is isolated to dedicated sheets.

---

## 2. File map

| Layer | Location | Contents |
| --- | --- | --- |
| Tokens + utilities | `apps/web/src/app/globals.css` | `:root` tokens, typography, glass, buttons, fields, badges, shell, overlays, motion, responsive and reduced-motion rules, plus public form (`--pub-*`), QR workspace, print-sheet and offline CSS sections |
| UI primitives | `apps/web/src/components/ui/` | Barrel `index.ts`: Glass, Button, Badge, Badges, PageHeader, StatCard, ChartCard, SegmentedControl, FormFields, Modal, Drawer, ConfirmDialog, Toast, Skeleton, EmptyState, Avatar, Tabs, CopyButton, DataTable, BrandMark |
| Charts | `apps/web/src/components/charts/` | `index.ts` barrel — `ActivityRibbon`, `ActivityRibbonCard`, `LeadFlowChart`, `ScoreDonutChart`, `PipelineBars`, `CampaignRankBar`, `ProfileBreakdownBars`, `CampaignsCreatedChart`, `ArrivalPatternChart` |
| Shell | `apps/web/src/components/layout/` | `DashboardShell`, `Sidebar`, `Topbar`, `MobileDrawer`, `AuroraLayer`; `PagePlaceholder` remains in the folder but is unreferenced and not routed |
| Aurora engine | `apps/web/src/components/background/Aurora.tsx` | Vendor-supplied React Bits WebGL2 Aurora; do not rewrite its pointer/physics logic |
| Overview | `apps/web/src/components/overview/` | `OverviewView`, `KpiGrid`, `LeadFlowCard`, `LiveFeedCard`, `Onboarding`, `PipelineCard`, `ScoreMixCard`, `ShareCard`, `TopCampaignsCard`, `LeadDrawer` |
| Leads | `apps/web/src/components/leads/` | `LeadsView`, `LeadsFilters` |
| Campaigns | `apps/web/src/components/campaigns/` | `CampaignsView`, `CampaignWorkflowCard`, `CampaignCard`, `CampaignFlowDiagram`, `CampaignDetailView`, `CampaignRenameCard`, `CampaignFormEditor`, `CampaignFormPreview`, `CampaignQrPanel`, `DeleteCampaignDialog` |
| Analytics | `apps/web/src/components/analytics/` | `AnalyticsView`, `AnalyticsFilters`, `AnalyticsKpis`, `AnalyticsTrendCard`, `AnalyticsArrivalSection`, `AnalyticsCampaignCards`, `AnalyticsScorePipelineCards`, `AnalyticsProfileSection` |
| Export | `apps/web/src/components/export/` | `ExportView` |
| QR Codes | `apps/web/src/components/qr/` | `QrCodesView`, `QrSummaryStrip`, `QrCampaignGroup`, `QrCurrentCard`, `QrHistoryRow`, `QrTile`, `QrActions`, `QrCreateDialog`, `QrPrintSheets`, `usePrimaryQr`, `types` |
| Public form | `apps/web/src/components/public/` | `PublicFormShell`, `MediaVideo`, `PublicForm`, `PublicFormView`, `PublicFormSkeleton`, `CelebrationLottie`, `celebrationFloaters.json` |
| Route loading | `apps/web/src/components/loading/` | `OverviewSkeleton`, `LeadsSkeleton`, `CampaignsSkeleton`, `CampaignDetailSkeleton`, `AnalyticsSkeleton`, `ExportSkeleton`, `QrCodesSkeleton`; public `PublicFormSkeleton` lives in `public/` |
| Offline / PWA | `apps/web/src/lib/offline/`, `apps/web/src/sw/`, `apps/web/scripts/`, `apps/web/public/f/` | IndexedDB `db.ts`, `outbox.ts`, `sync.ts`, `sync-core.ts`, `channel.ts`, `transport.ts`; service worker source `public-sw.ts` bundled by `build-sw.mjs` to `public/f/sw.js`; `manifest.webmanifest`, `icon.svg` |
| App routes | `apps/web/src/app/` | `/login`, `/dashboard` (Overview), `/dashboard/leads`, `/dashboard/campaigns`, `/dashboard/campaigns/[id]`, `/dashboard/analytics`, `/dashboard/qr`, `/dashboard/export`, `/f/[campaignId]`, `/f/q/[token]` |
| Utilities | `apps/web/src/lib/` | `api.ts`, `auth.ts`, `format.ts`, `overview.ts`, `realtime.ts`, `analytics.ts`, `leads.ts`, `avatars.ts`, `cn.ts`, `useMediaQuery.ts` |
| Public assets | `apps/web/public/` | `avatars/lead-01.jpg`…`lead-10.jpg`, `images/login-campus.jpg`, `media/students-zoom.mp4` + `students-zoom-poster.jpg`, `f/` PWA files |

Import primitives from `@/components/ui/<File>` (or the `@/components/ui` barrel) and charts from `@/components/charts`.

---

## 3. Design tokens

All runtime tokens live in `:root` in `apps/web/src/app/globals.css` and are consumed by CSS utilities and Tailwind arbitrary values such as `text-[var(--text-muted)]`.

### 3.1 Colour

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#04060b` | App/page background, chart stroke cut-outs |
| `--bg-elevated` | `#0a1020` | Tooltip and select option solid fallback |
| `--text` | `#f4f7ff` | Primary text, headings, KPI numbers |
| `--text-muted` | `#a9b4d0` | Body copy, secondary labels, nav idle |
| `--text-faint` | `#6f7c9e` | Meta text, chart ticks, helper copy |
| `--accent` | `#4f7cff` | Blue brand accent, chart gradient start |
| `--accent-2` | `#37d5ff` | Cyan accent, eyebrows, focus ring, active icons |
| `--accent-grad` | `linear-gradient(135deg, #4f7cff, #37d5ff)` | Brand tile, active nav rail, selected toggle fill |
| `--live` | `#3ddc97` | Live connection, positive signal |
| `--danger` | `#ff5c7a` | Errors, destructive actions |
| `--warning` | `#ffb547` | Warnings, reconnecting state |
| `--score-hot` | `#ff6b5e` | Hot lead score |
| `--score-warm` | `#ffb547` | Warm lead score |
| `--score-cold` | `#5fa8ff` | Cold lead score |
| `--score-unscored` | `#6f7c9e` | Unscored leads |
| `--status-new` | `#37d5ff` | New status |
| `--status-contacted` | `#5fa8ff` | Contacted status |
| `--status-qualified` | `#a78bfa` | Qualified status |
| `--status-converted` | `#3ddc97` | Converted status |
| `--status-archived` | `#7b86a3` | Archived status |
| `--chart-grid` | `rgba(255,255,255,0.06)` | Horizontal chart grid lines |
| `--chart-cursor` | `rgba(55,213,255,0.35)` | Area chart hover cursor |
| Focus outline (literal) | `#37d5ff` | `:focus-visible` 2 px ring, 2 px offset |

Semantic text colours on glass use lighter inks for contrast: positive `#6ff0bc`, negative `#ff9aae`, warning `#ffd28f`, info `#8be8ff`, violet `#cbbdff`, accent ink `#b7c8ff`.

#### Public form tokens (`--pub-*`)

The public form is a scoped light surface. `.public-page` defines its own tokens and `color-scheme: light`; these are deliberately not promoted to `:root` and must not leak into the admin shell.

| Token | Value | Use |
| --- | --- | --- |
| `--pub-ink` | `#0b1428` | Public headings and field values |
| `--pub-ink-soft` | `#33405c` | Public labels and body copy |
| `--pub-muted` | `#5a6784` | Helper, cached-copy and offline notes |
| `--pub-line` | `#dbe3f2` | Field borders, dividers and card structure |
| `--pub-field` | `#f7f9ff` | Field background |
| `--pub-blue` | `#2f6bff` | Public primary gradient start, links and focus |
| `--pub-cyan` | `#1bb8ff` | Public primary gradient end and accents |

`.public-page` also sets the public background to `var(--bg)` and uses system sans typography. The public card uses local blue→cyan gradient primary buttons with white text — the only exception to the admin pure-white primary rule.

### 3.2 Glass material

| Token | Value |
| --- | --- |
| `--glass-fill` | `rgba(255,255,255,0.055)` |
| `--glass-fill-strong` | `rgba(255,255,255,0.085)` |
| `--glass-border` | `rgba(255,255,255,0.1)` |
| `--glass-border-hi` | `rgba(255,255,255,0.18)` |
| `--glass-blur` | `blur(24px) saturate(150%)` |
| `--glass-shadow` | `0 24px 60px -24px rgba(0,0,0,0.78), 0 2px 10px rgba(0,0,0,0.35)` |
| `--glass-inner` | `inset 0 1px 0 rgba(255,255,255,0.1)` |
| `--glass-tint` | diagonal blue/cyan wash at 10% → 3.5% → transparent |

Classes: `.glass` (default), `.glass-elevated` (overlays/modals/login), `.glass-interactive` (hover lift −2 px + border highlight), `.glass-glow` (cyan border/glow for the Share card), `.glass-panel` (flat nested inset: white 4%, white 6% border, radius 16 px). All glass surfaces fall back to `rgba(12,18,34,0.92)` when `backdrop-filter` is unsupported.

### 3.3 Radii, spacing and layout

| Token | Value | Use |
| --- | --- | --- |
| `--radius-sm` | `10px` | Small chips, icon buttons |
| `--radius-md` | `12px` | Buttons, inputs, icon chips, nav rows |
| `--radius-lg` | `16px` | Glass insets, onboarding steps |
| `--radius-xl` | `20px` | QR tile |
| `--radius-2xl` | `24px` | Glass cards, sidebar, modal/drawer |
| `--radius-full` | `999px` | Badges, pills, avatars |
| `--content-max` | `1440px` | Page content max width |
| `--gutter-x` | `28px` | Desktop page/topbar horizontal padding |
| `--gutter-x-mobile` | `16px` | Mobile horizontal padding |
| `--sidebar-w` | `260px` | Desktop sidebar width |
| `--sidebar-w-collapsed` | `76px` | Collapsed icon rail |
| `--sidebar-inset` | `14px` | Floating sidebar offset from edges |
| `--topbar-h` | `68px` | Sticky topbar height |
| `--card-pad` | `22px` | Default card inner padding |
| `--grid-gap` | `18px` | Gap between cards |

Grid rhythm: 4-column KPI grid ≥ 1280 px (2×2 ≥ 520 px, 1 col below), 3-column chart rows (`xl:grid-cols-3`) with 2/3-width heroes via `xl:col-span-2`, and 1-column stacking below `md`. Radius scale: 10 → 12 → 16 → 20 → 24 → full.

### 3.4 Typography

Font stack: `var(--font-montserrat), "Montserrat", ui-sans-serif, system-ui, sans-serif`. Base body: 14.5 px / 22 px, weight 500. Montserrat weights are loaded by the variable font files in `apps/web/src/app/fonts/`.

| Class | Size / line-height | Weight | Tracking | Use |
| --- | --- | --- | --- | --- |
| `.eyebrow` | 11.5 / 16 px | 700 | 0.09em, uppercase | Card/section overline, cyan |
| `.eyebrow-muted` | inherits | 700 | 0.09em | Muted overline (`--text-faint`) |
| `.page-title` | `clamp(28px, 2.2vw, 30px)` / 36 px | 800 | −0.02em | Page `h1` |
| `.card-title` | `clamp(20px, 1.6vw, 22px)` / 28 px | 700 | −0.015em | Card `h2` |
| `.card-title-sm` | 16 / 24 px | 700 | −0.01em | Card sub-heading |
| `.big-number` | 38 / 44 px | 800 | −0.03em, tabular | KPI value |
| `.tabular` | inherits | inherits | `font-variant-numeric: tabular-nums` | Counts, dates, percentages, chart labels |
| `.text-muted` / `.text-faint` / `.text-accent` | inherits | — | — | Text colour helpers |

Usage rules: one `h1` per page (`PageHeader`), card titles are `h2`, sub-sections `h3`. Never use tabular figures for prose; always for numbers that can change. No font sizes below 11 px in dashboard chrome.

Public typography: `.public-page` overrides the font stack to the system sans stack and uses its own light-surface sizes (public title down to 25 px on small phones; inputs remain at 16 px on `< 640 px` to prevent iOS zoom). Do not apply `.eyebrow`, `.page-title` or dashboard ink tokens to the public card.

### 3.5 Motion tokens

| Token | Value |
| --- | --- |
| `--motion-fast` | `120ms` |
| `--motion-base` | `180ms` |
| `--motion-med` | `220ms` |
| `--motion-slow` | `320ms` |
| `--ease-out-quint` | `cubic-bezier(0.22, 1, 0.36, 1)` |
| `--ease-standard` | `ease` |

Utilities: `.rise` (320 ms translateY(10px) + fade, `both`), `.skeleton` (1.4 s shimmer), `.feed-row-flash` (rise + 1.6 s cyan row flash), `.live-pill[data-status="live"] .live-dot` (1.6 s breathing dot), overlay/modal/drawer entrance keyframes (`overlayIn`, `modalIn`, `drawerIn`, `drawerInLeft`, `toastIn`). Active press feedback on buttons is `scale(0.98)` over 120 ms.

Public motion: `.public-card` rises once over 460 ms and is disabled outright under reduced motion. `CelebrationLottie` checks `prefers-reduced-motion`: when reduced it renders a static frame (`goToAndStop`) instead of autoplaying the celebration. `MediaVideo` loops the muted video; its reduced-motion behavior is not separately verified, so do not claim it is motion-safe beyond normal browser/pause behavior.

### 3.6 Elevation, skeleton and z-layers

| Token | Value | Use |
| --- | --- | --- |
| `--shadow-glass` | alias `--glass-shadow` | Default cards |
| `--shadow-glass-hover` | deeper lift shadow | `.glass-interactive:hover` |
| `--shadow-elevated` | deeper modal shadow | `.glass-elevated` |
| `--shadow-focus` | `0 0 0 3px rgba(55,213,255,0.12)` | Input focus halo |
| `--skeleton-base` | `rgba(255,255,255,0.06)` | Skeleton shimmer ends |
| `--skeleton-highlight` | `rgba(255,255,255,0.13)` | Skeleton shimmer midpoint |
| `--z-aurora` | `0` | Fixed Aurora background |
| `--z-content` | `10` | Shell main and boot screen |
| `--z-topbar` | `20` | Sticky topbar |
| `--z-sidebar` | `30` | Desktop sidebar |
| `--z-mobile-overlay` | `55` | Mobile nav scrim |
| `--z-mobile-drawer` | `60` | Mobile nav panel |
| `--z-overlay` | `70` | Modal/drawer/drawer scrim |
| `--z-toast` | `90` | Toast viewport |

Never jump z-index ad hoc; if a new layer is required, add a token here first.

### 3.7 Focus and scrollbars

- `:where(a, button, input, textarea, select, [tabindex]):focus-visible` → `outline: 2px solid #37d5ff; outline-offset: 2px`.
- Inputs also show a cyan 55% border plus a 3 px 12% halo on focus; invalid inputs switch to a rose 55% border via `aria-invalid="true"`.
- Scrollbars are thin, transparent track, 8 px rounded white-16% thumb.

---

## 4. UI primitives (`apps/web/src/components/ui/`)

### 4.1 `GlassCard` and `GlassPanel` — `Glass.tsx`

```tsx
<GlassCard
  as="section"
  variant="default"      // default | elevated | interactive | glow
  padding="md"           // none | sm (16) | md (20/24) | lg (24/32)
  accent="cyan"          // blue | cyan | green | amber | rose | violet | neutral
  rise
  aria-labelledby="card-title"
>
  ...
</GlassCard>

<GlassPanel className="p-4">Nested inset content</GlassPanel>
```

- `as` accepts any element/component, e.g. `as={Link}` with `href` for clickable cards (see `StatCard`).
- `accent` writes `data-accent` for semantic tinting; icon chips inside cards still use `.chip-*` classes.
- Use `variant="glow"` at most once per screen for the primary share/focal card. `variant="interactive"` is only for cards that navigate or open something.
- **Do:** put padding on `GlassCard` and let children fill it. **Don't:** nest `.glass` inside `.glass`; use `GlassPanel` for inset groups and dividers.

### 4.2 `Button`, `IconButton`, `buttonVariants` — `Button.tsx`

```tsx
import { Button, IconButton, buttonVariants } from "@/components/ui/Button";

<Button variant="primary" size="md" icon={<Plus size={18} />}>
  New campaign
</Button>
<Button variant="glass" loading={saving}>Save changes</Button>
<IconButton label="Copy campaign link" icon={<Copy size={16} />} />
<Link href="/dashboard" className={buttonVariants({ variant: "glass", size: "sm" })}>
  Back to Overview
</Link>
```

| Prop | Values | Default | Notes |
| --- | --- | --- | --- |
| `variant` | `primary` \| `glass` \| `ghost` \| `danger` | `primary` | `primary` = pure white background, black text, no gradient |
| `size` | `sm` (36 px) \| `md` (40 px) | `md` | Both meet touch target on mobile except compact sm; use 40 px icon buttons |
| `loading` | boolean | `false` | Disables button, sets `aria-busy`, swaps icon for `LoaderCircle` spinner |
| `icon` / `iconRight` | ReactNode | — | Icon is hidden while loading |
| `fullWidth` | boolean | `false` | Adds `w-full` |
| `type` | native button type | `"button"` | Pass `type="submit"` inside forms |

`IconButton` requires `label: string` (rendered as both `aria-label` and tooltip/title) and `icon: ReactNode`; props: `variant: "ghost" | "glass"`, `size: "sm" | "md"`, `loading`. Size sm is 32 px and intended for dense in-card actions; mobile tap targets that stand alone should stay md (40 px).

Button variants:
- `primary` — white fill, black text, white hairline, white-tinted lift shadow; hover keeps pure white with a slightly stronger shadow. Used once per view for the main action.
- `glass` — translucent white 5.5%, glass border, 16 px backdrop blur, inner highlight. Secondary actions.
- `ghost` — transparent, muted text; hover white 6% wash. Tertiary actions and icon buttons.
- `danger` — rose 14% fill, rose 32% border, `#ff9aae` text. Destructive confirmations only.

**Do:** label buttons with verbs ("New campaign", "Download PNG", "Try again"). **Don't:** use `primary` for cancel/close, stack multiple primaries in one row, or use `danger` without a confirmation step for destructive irreversible actions.

### 4.3 `Badge`, `Pill`, `ScoreBadge`, `StatusPill`, `LivePill`, `DeltaPill` — `Badge.tsx`, `Badges.tsx`

```tsx
<Badge tone="positive">+12 this week</Badge>
<Pill tone="info">Default schema</Pill>
<Badge tone="neutral">—</Badge>

<ScoreBadge score={lead.score} />          // hot | warm | cold | null → Unscored
<StatusPill status={lead.status} />        // new | contacted | qualified | converted | archived | unknown
<LivePill status={status} onClick={reconnect} />
<DeltaPill value={0.124} />                // +12.4% / -3.0% / —
```

- `Badge` tones: `neutral`, `positive`, `negative`, `warning`, `info`, `accent`. `Pill` uses the same tones with slightly larger padding (`.pill`).
- `ScoreBadge` never fabricates a score: `null` renders "Unscored" (`data-score="unscored"`).
- `StatusPill` is case-insensitive, falls back to a title-cased unknown value with `data-status="other"`.
- `LivePill` reflects the real Socket.IO state (`live` / `reconnecting` / `offline`); when `onClick` is provided it becomes a reconnect button with `title="Reconnect and refresh the live feed"`.
- `DeltaPill` renders `—` (neutral, titled "Not enough data for a comparison") when `value` is `null`/non-finite. Otherwise it formats a ratio as a signed one-decimal percentage with an up/down arrow.

**Do:** pair colour with text or an icon (never colour alone). **Don't:** invent a score value for an unscored lead or show a green Live pill while the socket is disconnected.

### 4.4 `PageHeader` — `PageHeader.tsx`

```tsx
<PageHeader
  overline="COMMAND CENTER"
  title="Overview"
  meta={<LivePill status={status} onClick={handleLivePillClick} />}
  subtitle="A live view of every lead captured at your events."
  actions={<Button onClick={openModal}>New campaign</Button>}
/>
```

- Renders `<header>` with `.eyebrow`, `h1.page-title`, optional inline `meta` (status pill), optional subtitle, and right-aligned actions stacked on mobile (`md:flex-row md:items-end md:justify-between`).
- **Do:** use one `PageHeader` per route; put route-level actions in `actions`. **Don't:** wrap the page header in a glass card; it sits directly on the black/Aurora background.

### 4.5 `StatCard` — `StatCard.tsx`

```tsx
<StatCard
  label="Total leads"
  value={formatNumber(data.totalLeads)}
  icon={Users}
  chip="blue"
  href="/dashboard/leads"
  sub={<span className="text-faint">No leads yet</span>}
  delay={0}
/>
```

- Renders a `GlassCard` with `.kpi-card` (min-height 164 px, 20 px padding) and `.rise`; when `href` is set it becomes a `next/link` interactive card and `aria-label` defaults to `"{label}: {value}"`.
- `chip` tones: `blue`, `cyan`, `hot`, `green`, `amber`, `rose`, `violet`, `neutral`; sets the 38 px rounded-12 icon tile CSS vars (`--chip-color/-bg/-border`).
- `sub` accepts text, `Badge`, `DeltaPill`, or any inline metadata. Keep it to one line where possible; it has a 24 px reserved height to prevent layout shift.
- `delay` in ms drives the `.rise` stagger (`index * 60` in `KpiGrid`).
- **Do:** show an honest zero/empty hint ("No leads yet", "Scoring not configured yet"). **Don't:** use StatCard for non-numeric content or put more than one primary metric per card.

### 4.6 `ChartCard`, `ChartHeading`, `EmptyChart`, `GlassTooltip` — `ChartCard.tsx`

```tsx
<ChartCard
  eyebrow="LEAD FLOW"
  title="Leads over time"
  titleId="lead-flow-title"
  right={<SegmentedControl ... />}
  className="p-5 sm:p-6"
  bodyClassName="mt-2"
>
  <LeadFlowChart ... />
</ChartCard>

<EmptyChart
  icon={Inbox}
  title="No leads yet"
  description="Open the campaign form or share its QR code to see the first arrival here."
>
  <a className="btn btn-glass btn-sm" href={openFormUrl}>Open form</a>
</EmptyChart>

<GlassTooltip
  title={point.fullLabel}
  rows={[{ label: "leads", value: formatNumber(point.leads), color: "#37D5FF" }]}
/>
```

- `ChartCard` renders a `section.glass` flex column with 22 px padding, 24 px radius and `aria-labelledby={titleId}` (must match `ChartHeading`/`titleId`). `variant` is `default | glow`, `padding` defaults to `none` because the card applies `p-[22px]` itself.
- `ChartHeading` is the shared header: eyebrow + `h2.card-title` + optional right slot (range toggle, "View all" link, or badge).
- `EmptyChart` is the chart-specific empty state: neutral 38 px icon chip, one-line title, 13 px faint description and optional action. Use it inside the chart body at the same height as the chart so the card does not collapse.
- `GlassTooltip` is the only tooltip surface for charts: dark glass (`rgba(10,16,32,0.9)` + 18 px blur), rounded 14 px, hairline highlight, optional title, rows with colour dot + muted label + tabular bold value, optional footer. Recharts custom `content` must render `GlassTooltip` (or a chart-specific wrapper that does).

**Do:** reserve the chart height (`h-[240px] md:h-[280px]` or explicit `ResponsiveContainer height`) in loading, empty and filled states. **Don't:** use the default Recharts tooltip or legend styling.

### 4.7 `SegmentedControl` — `SegmentedControl.tsx`

```tsx
<SegmentedControl
  options={[{ value: 7, label: "7 days" }, { value: 14, label: "14 days" }, { value: 30, label: "30 days" }]}
  value={range}
  onChange={setRange}
  ariaLabel="Lead flow window"
/>
```

- Renders `.segmented` with `.segmented-btn` buttons, `aria-pressed`, roving `tabIndex` and Left/Right arrow key support. Selected state uses the blue/cyan glass fill.
- **Do:** use for mutually exclusive view windows/filters with 2–5 short options. **Don't:** use for navigation between routes; use `Tabs` or the sidebar.

### 4.8 Form fields — `FormFields.tsx`

```tsx
<Input
  id="campaign-name"
  label="Campaign name"
  value={name}
  onChange={(event) => setName(event.target.value)}
  placeholder="e.g. Open Day — Lagos"
  hint="Shown on the public form."
  error={formError}
  required
/>

<Select label="Program" value={program} onChange={...}>
  <option value="">Select…</option>
  <option value="bachelor">Bachelor's</option>
</Select>

<Textarea label="Notes" rows={4} value={notes} onChange={...} />

<Checkbox
  label="I consent to be contacted"
  description="Required before submitting the form."
  checked={consent}
  onChange={...}
/>
```

- All fields share `.input` styling: 44 px min-height, 12 px radius, white 4.5% fill, glass border, cyan focus border + halo, rose invalid border driven by `aria-invalid`.
- `Input`/`Select`/`Textarea` accept `label`, `hint`, `error`, `required`, `fieldClassName` plus native props/ref. `error` renders a `role="alert"` message and sets `aria-invalid`/`aria-describedby`; `hint` renders muted helper text. `Select` adds a lucide `ChevronDown` overlay and `appearance: none`.
- `Checkbox` wraps the native checkbox in a 44 px glass `.checkbox-row` with label + optional description and error. Native `accent-color` is cyan.
- **Do:** keep labels visible above the field; never rely on placeholder as a label. **Don't:** use inputs without associated `id`/label or put validation errors in a toast only.

### 4.9 `Modal`, `Drawer`, `ConfirmDialog` — `Modal.tsx`, `Drawer.tsx`, `ConfirmDialog.tsx`

```tsx
<Modal open={open} onClose={close} title="New campaign" description="..." size="md" footer={...}>
  ...
</Modal>

<Drawer open={Boolean(lead)} onClose={close} title="Lead details">
  ...
</Drawer>

<ConfirmDialog
  open={confirmOpen}
  onClose={() => setConfirmOpen(false)}
  onConfirm={deleteCampaign}
  title="Delete campaign?"
  description="3 leads are attached; campaigns with leads can't be deleted."
  confirmLabel="Delete campaign"
  tone="danger"
  loading={deleting}
/>
```

- All three are client components; they render nothing when closed. Opening locks body scroll, focuses `[data-autofocus]` or the first focusable element/panel, traps Tab/Shift+Tab, closes on Escape and backdrop mouse-down, and restores focus/scroll on close.
- `Modal` renders `.overlay` + `.glass.glass-elevated.modal-panel`, `role="dialog"`, `aria-modal`, labelled by the title; props: `open`, `onClose`, `title`, `description?`, `children`, `footer?`, `size?: "sm" | "md"`, `className?`, `closeLabel?`. Use `data-autofocus` on the preferred initial field.
- `Drawer` renders a right-side `.drawer-overlay` + `.glass.glass-elevated.drawer-panel` (470 px desktop, full width mobile, header with close button, scrollable body). The lead detail drawer is the only place full lead PII is rendered; it is read-only in Gate 1.
- `ConfirmDialog` composes `Modal` (sm) with description + Cancel/Confirm buttons. `tone="danger"` uses the danger button variant; `loading` disables both actions.
- **Do:** use `ConfirmDialog` for destructive or irreversible actions and explain the consequence from real API data. **Don't:** nest modals, use a modal for a simple inline form, or hide the close control.

### 4.10 `ToastProvider` / `useToast` — `Toast.tsx`

```tsx
// app/dashboard/layout.tsx or DashboardShell
<ToastProvider>{children}</ToastProvider>

// any client component below the provider
const { toast } = useToast();
toast("Campaign created", "success");
toast("Could not copy the link. Copy it manually instead.", "error");
```

- `useToast()` returns `{ toast(message, tone?) }`; `tone` is `"info" | "success" | "error"` (default `"info"`). Messages auto-dismiss after 4 s, keep at most 3 stacked items and render in a fixed bottom-right polite live region (full-width stack on mobile). Icons are lucide `Check`/`TriangleAlert`; colours are text/border accents on dark glass.
- Throws if used outside `ToastProvider`.
- **Do:** confirm async success/failure (create, copy, download). **Don't:** use toasts for field-level validation messages or as the only error state for page-level load failures.

### 4.11 `Skeleton` — `Skeleton.tsx`

```tsx
<Skeleton className="h-4 w-28" />
<Skeleton className="h-9 w-56 rounded-xl" />
```

- Renders a decorative `div.skeleton` (`aria-hidden`) using the shimmer gradient tokens. Compose skeletons to mirror the final card layout exactly (see `components/loading/OverviewSkeleton.tsx` and `ShellBoot`).
- **Do:** keep skeleton blocks the same size as their final content and wrap the region in `aria-busy="true"` with a label. **Don't:** show spinners or generic grey pages for first paint.

### 4.12 `EmptyState` — `EmptyState.tsx`

```tsx
<EmptyState
  icon={Inbox}
  title="No leads yet"
  description="Open the campaign form or share its QR code to see the first arrival here."
  iconClassName="chip-neutral"
>
  <Button variant="glass" size="sm">Open form</Button>
</EmptyState>
```

- Centered icon chip + title + 13 px faint description + optional action. Use `EmptyChart` inside chart bodies and `EmptyState` for general panels/pages.
- **Do:** explain what is missing and the real next step. **Don't:** suggest fake data or automatically seed demo rows.

### 4.13 `Avatar` and `Initials` — `Avatar.tsx`

```tsx
<Avatar name="Ada Verification" />
<Avatar name="Ada Verification" size="lg" shape="circle" />
<Avatar email="adeyemoses089@gmail.com" tone="accent" shape="circle" />
<Avatar icon={<UserPlus size={18} />} />
<Initials name="Ada Verification" />        // "AV"
<Initials email="ops@example.com" />        // "OP"
```

- `Avatar` sizes: `sm` (32), `md` (38), `lg` (44); shapes `rounded` (12 px radius) or `circle`; tone `tint` picks a deterministic tint from the name/email hash (`avatarTintForName`) and `accent` uses the blue/cyan gradient for the admin identity. `icon` replaces initials (e.g., unknown-name lead). `title` sets tooltip and exposes the avatar label; without `title` it is decorative (`aria-hidden`).
- `Initials` computes from name (first + last initial) or email local part; falls back to `"?"` unless `fallback` is passed.

### 4.14 `Tabs` and `TabPanel` — `Tabs.tsx`

```tsx
const [tab, setTab] = useState<"overview" | "form">("overview");

<Tabs
  tabs={[
    { value: "overview", label: "Overview" },
    { value: "form", label: "Form editor" },
  ]}
  value={tab}
  onChange={setTab}
  ariaLabel="Campaign sections"
  panelId="campaign-panel"
/>
<TabPanel active={tab === "overview"} id="campaign-panel">...</TabPanel>
```

- Renders `.tabs` + `.tab` buttons with `role="tablist"`, `role="tab"`, `aria-selected`, roving tab index, Left/Right arrow navigation, optional icons and disabled tabs. `panelId` links tabs to the panel via `aria-controls`; `TabPanel` renders `role="tabpanel"` with the matching `id`.
- **Do:** use Tabs for in-page view switching (e.g., campaign detail panels, Analytics chart modes). **Don't:** use Tabs for primary route navigation.

### 4.15 `CopyButton` — `CopyButton.tsx`

```tsx
<CopyButton
  value={url}
  label="Copy campaign link"
  iconOnly
  onCopy={() => toast("Link copied", "success")}
  onError={() => toast("Could not copy the link. Copy it manually instead.", "error")}
/>

<CopyButton
  value={url}
  label="Copy link"
  variant="glass"
  size="sm"
  className="flex-1"
/>
```

- Client component using `navigator.clipboard.writeText`. Shows `Check` + "Copied" for 1.6 s, then returns to `Copy` + label. Props: `value`, `label`, `copiedLabel`, `iconOnly`, `variant`, `size`, `className`, `disabled`, `iconSize`, `onCopy`, `onError`. Does not depend on Toast; communicate failure via `onError`.
- Disabled when `value` is empty; never copies placeholder URLs.

### 4.16 `DataTable` — `DataTable.tsx`

```tsx
<DataTable
  ariaLabel="Leads"
  rows={leads}
  getRowId={(lead) => lead.id}
  columns={[
    { key: "name", header: "Lead", sortable: true, render: (lead) => getLeadName(lead.data) },
    { key: "campaign", header: "Campaign", render: (lead) => lead.campaignName },
    { key: "created", header: "Created", sortable: true, align: "right", render: (lead) => formatDateTime(lead.createdAt) },
  ]}
  empty={<EmptyState icon={Inbox} title="No leads found" description="Try another filter." />}
  loading={loading}
  sort={sort}
  onSortChange={setSort}
  selectedIds={selectedIds}
  onSelectionChange={setSelectedIds}
  onRowClick={(lead) => setSelectedLead(lead)}
  page={page}
  pageSize={25}
  total={pagination.total}
  onPageChange={setPage}
/>
```

- Generic `<T>`. Columns: `{ key, header, render(row), sortable?, align?: "left" | "center" | "right", className?, headerClassName? }`. Row identity via `getRowId`.
- Features: sticky glass header, sortable header buttons with up/down/up-down lucide indicators (`onSortChange` receives `{ key, direction }`), optional bulk selection with select-all indeterminate state (`selectedIds`/`onSelectionChange`), clickable rows that ignore interactive children (`button`, `a`, `input`, `select`, `textarea`, `label`), empty row via `empty`, loading state (`aria-busy`), and pagination footer (`page`, `pageSize`, `total`, `onPageChange`).
- This is a pattern-level primitive for the Leads workspace; server-side querying/sorting/pagination remains driven by the real API query params (`page`, `pageSize`, filters, search).

---

## 5. Charts (`apps/web/src/components/charts/`)

All charts use Recharts (named imports only), custom `GlassTooltip`, tabular axes, `isAnimationActive={!reducedMotion}`, animation duration 1000 ms ease-out, and explicit-height `ResponsiveContainer` (`minWidth={10} minHeight={10}`). Axis ticks inherit `--text-faint`; horizontal grid is `--chart-grid` with `strokeDasharray="4 6"`; axis lines and vertical grid are hidden. Every chart exposes a `role="img"` `aria-label` numeric summary and handles loading/empty/single-point states.

| Component | File | Key props | Visual pattern |
| --- | --- | --- | --- |
| `ActivityRibbon` | `ActivityRibbon.tsx` | `data: {label, value}[]`, `label`, `unit`, `defaultIndex`, `onIndexChange`, `formatValue`, `color`, `width`, `height`, `className` (+ full React Bits props) | Vendor-supplied React Bits hourly scrubber; pointer/keyboard physics untouched; only colours tokenized. Used inside `ActivityRibbonCard`. |
| `ActivityRibbonCard` | `ActivityRibbonCard.tsx` | `hourly`, `hourlyTotal`, `busiestHour`, `totalLeads`, `className` | Glass card "Arrivals by hour" with last-24h ribbon, selected hour + busiest hour summary and `EmptyChart` when there are no leads. |
| `LeadFlowChart` | `LeadFlowChart.tsx` | `points: FlowPoint[]`, `tickInterval`, `ariaLabel`, `reducedMotion`, `className` | Monotone area chart, 2.5 px blue→cyan stroke, vertical blue gradient fill to transparent, dashed hover cursor, active cyan dot with background ring, compact Y ticks. |
| `ScoreDonutChart` | `ScoreDonutChart.tsx` | `slices: ScoreSlice[]`, `total`, `ariaLabel`, `reducedMotion`, `className` (also exports `SCORE_COLORS`) | Thick 176 px donut with 24 px track, rounded corners, center total ("leads"), hover dims other slices; score legend rows live in `ScoreMixCard` with value + percent links. |
| `PipelineBars` | `PipelineBars.tsx` | `rows: StatusRow[]`, `hrefForRow?`, `colors?`, `className` (also exports `STATUS_COLORS`) | Status rows with dot, count, percent, 8 px progress track and horizontal bar; each row links to `/dashboard/leads?status=<key>`. |
| `CampaignRankBar` | `CampaignRankBar.tsx` | `rows: TopCampaign[]`, `ariaLabel`, `reducedMotion`, `onSelect?`, `className` | Ranked horizontal bars (16 px, rounded right corners, blue→cyan gradient, soft track) with rank + truncated name ticks, right-side value labels and row click navigation. |
| `ProfileBreakdownBars` | `ProfileBreakdownBars.tsx` | `items: ProfileBreakdownItem[]`, `total`, `maxItems?`, `emptyLabel?`, `className` | Ranked list for country/course/program/education breakdowns: dot + label + count + percent + relative progress bar; supports optional links or a muted empty message. |
| `CampaignsCreatedChart` | `CampaignsCreatedChart.tsx` | `points: TimeSeriesPoint[]`, `ariaLabel`, `reducedMotion`, `unit?`, `height?`, `className` | Vertical bar chart over time with rounded top corners, blue→cyan gradient bars and `GlassTooltip`; default height 260 px. |
| `ArrivalPatternChart` | `ArrivalPatternChart.tsx` | `points: TimeSeriesPoint[]`, `ariaLabel`, `reducedMotion`, `height?`, `interval?`, `className` | Vertical bar pattern for day-of-week/hour distributions with blue bars, optional tick interval and `GlassTooltip`. |

Chart card pattern: wrap every chart in `ChartCard` (header with eyebrow/title/optional control, body with reserved height, footer note if needed). `LeadFlowCard`, `ScoreMixCard`, `PipelineCard`, `TopCampaignsCard`, `ActivityRibbonCard` and `LiveFeedCard` in `components/overview/` are the reference compositions.

Chart colour mapping:

- Lead flow / campaigns: `#4F7CFF → #37D5FF`.
- Scores: hot `#FF6B5E`, warm `#FFB547`, cold `#5FA8FF`, unscored `#6F7C9E`.
- Statuses: new `#37D5FF`, contacted `#5FA8FF`, qualified `#A78BFA`, converted `#3DDC97`, archived `#7B86A3`.
- A single data point still renders its mark (area dot/bar); never hide a chart just because one bucket has data.

---

## 6. Shell (`apps/web/src/components/layout/`)

| Component | Responsibility |
| --- | --- |
| `DashboardShell` | Client auth guard via `useAdminSession`; shows `ShellBoot` skeleton while loading/unauthenticated, session error card with retry/sign out on network failure, redirects unauthenticated users to `/login`; provides `RealtimeProvider` and `ToastProvider`; renders `AuroraLayer`, desktop `Sidebar`, `MobileDrawer`, `Topbar` and `<main className="shell-main"><div className="page-container">{children}</div></main>`. |
| `Sidebar` | Detached floating glass panel (260 px, 76 px collapsed rail, 14 px inset). Brand lockup (`BrandMark` + "Lead Capture Engine" + "LCE · Admissions"), exactly six real nav routes — Overview `/dashboard`, Leads `/dashboard/leads`, Campaigns `/dashboard/campaigns`, Analytics `/dashboard/analytics`, QR Codes `/dashboard/qr`, Export `/dashboard/export` — using `nav-item` + `data-active` + 3 px gradient rail + cyan active icon, collapse toggle, signed-in admin email and Sign out. No fake badges/counts. |
| `Topbar` | Sticky glass bar (68 px): mobile hamburger (`icon-btn`, `< lg`), route-derived section title/breadcrumb (`Overview`, `Leads`, `Campaigns`, `Campaign detail` under Campaigns for `/dashboard/campaigns/*`, `Analytics`, `QR Codes`, `Export`), `LivePill`, today's date (`formatToday`), admin initials avatar. No fake search, notifications or theme controls. |
| `MobileDrawer` | Off-canvas left glass navigation for `< 1024px`: scrim, 300 px panel, focus trap, Esc close, body scroll lock, focus restoration, `onNavigate` closes after click. Safe-area padding is handled by the panel CSS. |
| `AuroraLayer` | Fixed full-viewport background layer (`z-index: var(--z-aurora)`, `pointer-events: none`) containing a radial fallback gradient + bottom-rising `.aurora-wrap` and the WebGL2 `Aurora` canvas (`opacity 0.55` in the dashboard, `0.4` for login, `0.42` behind the public form). Mounted once per shell/login/public page. |
| `PagePlaceholder` | Legacy Gate 1 placeholder retained in the folder but currently unreferenced by any route. Do not revive it for unfinished work; every sidebar destination now renders a real workspace. |

Layout constants: sidebar 260 px (collapsed 76 px), sidebar inset 14 px, main left offset `calc(sidebar + inset)` = 274 px (90 px collapsed), topbar 68 px, page container max 1440 px with 28 px gutters (16 px mobile), content z-index 10 above Aurora z-index 0. Sidebar is hidden below 1024 px and the mobile drawer takes over.

Aurora rules: mount once; keep `pointer-events: none` and `aria-hidden`; the canvas never blocks navigation or text selection; reduced-motion users get a static first frame (the Aurora component checks `prefers-reduced-motion` and disables intro/motion/pointer interaction, and CSS animations collapse to 0.001 ms). Only the `AuroraLayer` wrapper controls size/opacity/placement; do not edit physics constants in `background/Aurora.tsx`.

---

## 7. Loading, empty and error states

| State | Pattern | Reference |
| --- | --- | --- |
| Route loading | Every dashboard route exports `const instant = false` and has a matching `loading.tsx` that renders a skeleton mirroring the final page grid, with `aria-busy="true"` and a descriptive `aria-label`: `OverviewSkeleton` ("Loading overview"), `LeadsSkeleton` ("Loading leads"), `CampaignsSkeleton` ("Loading campaigns") with nested `CampaignCardsSkeleton` ("Loading created campaigns"), `CampaignDetailSkeleton` ("Loading campaign"), `AnalyticsSkeleton` ("Loading analytics"), `ExportSkeleton` ("Loading export") and `QrCodesSkeleton` ("Loading QR codes"). | `components/loading/*`, `app/dashboard/**/loading.tsx` |
| Shell boot | Centered `ShellBoot` skeleton lines with `aria-busy="true" aria-label="Loading dashboard"`. | `DashboardShell.tsx` |
| Client data fetching | Keep the previous data visible during refresh; show the skeleton only on first paint when no snapshot exists. Abort stale requests with `AbortController` + request id guard. | `OverviewView.tsx`, `LeadsView.tsx`, `AnalyticsView.tsx` |
| Refresh error with data | Keep the last loaded data and show an inline `role="alert"` error card with Retry rather than replacing the workspace with an empty state. | `AnalyticsView.tsx`, `ExportView.tsx` |
| Empty data | Honest message + next real action: `Onboarding` when no campaigns exist; `EmptyState` for "No leads yet" / "No leads match these filters" / "No campaigns yet" (Campaigns and QR Codes) / "No campaigns to export" / "No campaigns yet" (Analytics); `EmptyChart` inside cards when a chart has no data in the active range; card-level hints like "New leads land in 'New'". | `Onboarding`, `EmptyState`, `EmptyChart` |
| API error | Inline `.glass.error-card` with `TriangleAlert` chip, `role="alert"`, plain-language title + API message, and a real "Try again" / "Retry" button; session errors use the dedicated session card. Never swallow errors into empty states. Campaign detail has dedicated "Campaign not found" and "Campaign unavailable" pages. | `CampaignsView.tsx`, `CampaignDetailView.tsx`, `QrCodesView.tsx`, `ExportView.tsx`, `DashboardShell.tsx` |
| Unauthorized | Any `401` clears `lce.token` and `router.replace("/login")`; protected dashboard routes redirect unauthenticated users to `/login`. Public form 404/410 are mapped to dedicated unavailable/paused views, not auth redirects. | `lib/api.ts`, `DashboardShell.tsx`, `PublicForm.tsx` |
| Truncated data | Show a `.glass-panel` `role="status"` note ("Showing overview for the most recent 5,000 leads.") when the snapshot cap is reached. Applies to Overview and Analytics. | `OverviewView.tsx`, `AnalyticsView.tsx`, `lib/api.ts` |
| Public form load states | `loading` → `PublicFormSkeleton` (public-card, `aria-busy`, "Loading form"); `missing` → "FORM UNAVAILABLE / This form isn't available"; `paused` → "QR CODE PAUSED / This QR code is no longer active"; `offline-unavailable` → offline first-load message + Retry; `error` → "CONNECTION PROBLEM / Couldn't load this form" with `role="alert"` detail + "Try again"; cached definition loaded from IndexedDB shows "Offline — showing the saved copy of this form." | `PublicForm.tsx`, `PublicFormSkeleton.tsx`, `PublicFormShell.tsx` |
| Public submission states | `success` → focused "RESPONSE RECEIVED" heading + celebration; `queued` → "WAITING TO SEND / Saved on this device", Sending…/Waiting to send indicator, queued count, privacy note, "Retry now" and "Submit another response"; `needs_attention` → `role="alert"` "NOT SENT YET / Your response needs attention", stored error, "Review details". On the form itself, pending entries surface in an outbox banner with Retry now / View pending. | `PublicForm.tsx`, `lib/offline/db.ts`, `lib/offline/sync.ts` |

---

## 8. Accessibility and responsiveness

- **Landmarks:** `<nav aria-label="Main navigation">` in the sidebar, `<main>` for page content, `<header>` for page/topbar, one `h1` per page, `h2` card titles, `h3` sub-sections. The public page wraps its content in `<main className="public-page">` and gives each public card an accessible label/heading id.
- **Keyboard:** every interactive element is a real `<button>`, `<a>` or form control; custom controls (`SegmentedControl`, `Tabs`, `Modal`, `Drawer`, `MobileDrawer`) implement arrow-key navigation and/or focus trapping; Escape closes overlays; focus returns to the trigger on close.
- **Focus ring:** 2 px cyan outline at 2 px offset on all `:focus-visible` targets. `Recharts` wrapper/surface/sector/rectangle focus outlines are removed only because charts are exposed as a single `role="img"` summary with an accessible label; provide a visible data summary/legend for detail. On the public success view, focus moves programmatically to the `tabIndex={-1}` confirmation heading so screen-reader users hear the result.
- **Status regions:** public load/submission states use `role="status"` / `aria-live="polite"` for success and queued views, and `role="alert"` for connection errors and the needs-attention view. Dashboard error cards use `role="alert"`.
- **Contrast:** body text and muted text are checked against glass; fact labels use `--text-muted` or `--text-faint` only for non-critical metadata. Accent body copy uses lighter inks (`#8be8ff`, `#b7c8ff`, `#cbbdff`, `#6ff0bc`, `#ffd28f`, `#ff9aae`). Public card copy uses the light-surface `--pub-*` inks instead of the dark-theme text tokens.
- **Touch targets:** icon buttons are 40×40 px (`IconButton` md / `.icon-btn`), buttons min-height 40 px, nav rows 44 px, checkboxes wrapped in 44 px rows. Mobile topbar/page containers include `env(safe-area-inset-*)`.
- **Dashboard breakpoints:** `< 1024px` → sidebar hidden, mobile drawer + hamburger; `< 768px` → drawer full width, toast stack full width, QR tile 140 px, QR summary stacks to 1 column and QR header actions align left; KPI grid 1 col below 520 px, 2 cols 520–1279 px, 4 cols ≥ 1280 px; card rows stack 1 col on mobile and expand to 3 columns at `xl`.
- **Public form breakpoints:** `≤ 1023px` → `.public-layout` stacks media above the form card, media uses `aspect-ratio: 16 / 8.4` capped at `34dvh`, card radius 23 px, tighter page padding; `≤ 639px` → tighter layout padding, media `16 / 8.6` capped at `30dvh`, single-column form fields, 16 px form inputs (prevents iOS zoom), 25 px title, smaller success burst/float offsets. The public shell targets mobile first.
- **Print isolation:** `@media print` sets `@page { margin: 16mm }`, hides `body *` with `visibility: hidden`, then reveals only the active print sheets (`.campaign-print-sheet` or `.qr-print-root` + `.qr-print-root *`) on a white background. QR printing additionally hides the dashboard shell chrome and every `.qr-page-root` child except `.qr-print-root`, forces `.qr-print-sheet` to a full A4 page with `page-break-after: always`, and uses `size: A4` for the QR `@page`.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` collapses all animation/transition durations, disables `.rise`, `.feed-row-flash`, `.skeleton` shimmer, live-dot breathing and `.public-card`'s 460 ms rise, removes `.glass-interactive:hover` translate, and Aurora disables its animation/pointer response. Charts pass `isAnimationActive={!reducedMotion}` via `usePrefersReducedMotion()`. `CelebrationLottie` checks reduced motion and stops on a static frame instead of looping. `MediaVideo` reduced-motion behavior has not been separately verified.
- **Semantic charts:** every chart wrapper has `role="img"` + `aria-label` (e.g., "Leads over time for the last 14 days: 42 leads, peak of 9 on 18 Dec."), empty text, and donut legend values as real text.
- **QR action labels:** every QR icon/action carries a specific `aria-label` (e.g., "Download PNG for Main QR", "Pause Main QR", "Open public form for Main QR (paused)", "View leads from Main QR"), and the print action exposes `aria-describedby` when printing is unavailable.

---

## 9. Usage rules and do/don't gallery

### 9.1 Content and states

| Do | Don't |
| --- | --- |
| Show real API values, including honest zeros and `—` when no comparison exists. | Hard-code sample metrics, fake counts, lorem ipsum, or fake "live" state. |
| Keep the six sidebar workspaces (`Overview`, `Leads`, `Campaigns`, `Analytics`, `QR Codes`, `Export`) plus the Campaign detail subroute; every route renders a real workspace. | Add dead links, decorative buttons, fake filter controls, unbacked status editing, or revive `PagePlaceholder` for unfinished work. |
| Show "Unscored" for `score: null` and "Scoring not configured yet" for all-unscored data. | Colour unscored leads as hot/warm/cold or invent a scoring formula in UI. |
| Render a real next step in empty states ("Create your first campaign", "Create campaign", "Open form", "Go to Overview"). | Auto-seed demo leads or suggest mock data. |
| Keep PII in the lead detail drawer only; truncate/avoid unnecessary PII in lists. | Dump full form responses into feed rows or logs. |
| Keep the public form's light `.public-card` inside the dark Aurora shell as a deliberate exception, including its system sans stack and local `--pub-*` tokens. | Mix the public light-card tokens into dashboard glass surfaces, or restyle the dashboard as a light theme. |
| Treat offline as device-local until confirmed: label queued responses "Saved on this device", surface needs-attention entries with their stored error, and only show "Sent" after server confirmation. | Claim an offline response was sent before the API confirms it, or hide queued/attention entries behind a toast. |

### 9.2 Colour and surface

| Do | Don't |
| --- | --- |
| Use `.glass` for outer cards and `.glass-panel` for nested insets. | Nest blur-on-blur or put `.glass` on every small element. |
| Use pure-white `.btn-primary` with black text for the single main action on a dark admin view. | Use the white primary style for Cancel, secondary actions, or multiple primaries in one row. |
| Use the public card's blue→cyan `.public-submit` gradient with white text for a primary action inside `.public-card`. | Use the admin white primary or dark-theme text/ink tokens inside the white public card. |
| Reserve score/status colours for their semantic badges, dots and chart segments. | Colour body copy in accent/status colours that fail contrast on glass. |
| Use `variant="glow"` for one focal card (Share). | Glow multiple cards or use glow to indicate clickability. |
| Keep icon chips 38 px, rounded-12, tinted bg + matching border + semantic icon. | Invent custom SVG icons, use emoji, or mix stroke weights. |

### 9.3 Typography and numbers

| Do | Don't |
| --- | --- |
| Use Montserrat locally and tabular figures for every KPI, count, percent and chart axis; keep the public page on its local system sans stack. | Load Google Fonts, use a second family in admin, or set numbers in proportional figures. |
| Use `.eyebrow` uppercase overlines and one `h1` per page. | Use multiple `h1`s, skip heading levels, or use uppercase for long prose. |
| Keep meta/helper copy at 12–13 px muted/faint and body at 14–14.5 px; public inputs stay 16 px below 640 px. | Shrink dashboard chrome below 11 px, use `--text-faint` for critical instructions, or let mobile inputs zoom. |

### 9.4 Motion

| Do | Don't |
| --- | --- |
| Stagger `.rise` on cards (50–60 ms) and keep durations ≤ 320 ms; let `.public-card` rise once at 460 ms. | Animate every element on the page or use long/bouncy entrances. |
| Flash a live arrival once (1.6 s) and stop. | Loop attention animations on data rows or pulse constantly. |
| Respect reduced motion in CSS, Aurora, Recharts, `CelebrationLottie` and the public card rise. | Ignore `prefers-reduced-motion`, force animations via inline styles, or claim `MediaVideo` is verified reduced-motion aware. |

### 9.5 Overlays and forms

| Do | Don't |
| --- | --- |
| Trap focus, close on Esc/backdrop, restore focus and lock scroll for Modal/Drawer/MobileDrawer. | Render overlay content without `role="dialog"`/`aria-modal` or leave background scroll active. |
| Use `ConfirmDialog` with the real consequence for destructive/lifecycle actions: campaigns with leads show "Campaign can't be deleted"; deleting an empty campaign confirms; pausing/reactivating a QR code explains scan, storage and lead attribution effects. | Use `window.confirm`, hide destructive actions behind icon-only buttons without labels, or delete/pause without confirmation. |
| Keep labels visible above glass inputs and put validation errors under the field with `role="alert"`. | Use placeholder-only labels or rely on toast for field errors. |
| Show loading state on submit and disable duplicate submits; use the `client_uuid` outbox so retries are idempotent. | Close the modal before the request resolves or allow double submission. |

### 9.6 Components and code

| Do | Don't |
| --- | --- |
| Import named lucide icons and Recharts pieces; import primitives from `@/components/ui`. | Import whole libraries or copy styles inline when a token/class exists. |
| Add new tokens to `:root` first, then consume them (`--pub-*` scoped to `.public-page`). | Hard-code new z-indexes, colours or radii in one-off components. |
| Keep chart tooltips on `GlassTooltip`, chart cards on `ChartCard`, and page headers on `PageHeader`. | Restyle Recharts defaults or recreate card headers ad hoc. |
| Render stored QR artifacts from the authenticated artifact API as object URLs; never regenerate a stored QR client-side, and keep paused codes in history. | Regenerate QR PNG/SVG in the browser, drop paused codes from the list, or create duplicate current codes. |
| Keep `background/Aurora.tsx` and `charts/ActivityRibbon.tsx` vendor code intact except colour token wiring. | Rewrite their pointer/physics logic or add a second WebGL surface. |

---

## 10. Composition recipes

### 10.1 Dashboard page

```tsx
<div className="flex flex-col gap-5">
  <PageHeader
    overline="LEADS"
    title="Leads"
    subtitle="Search, filter, review and export every captured lead."
    actions={<Button icon={<Download size={18} />}>Export .xlsx</Button>}
  />

  <GlassCard as="section" padding="none" className="p-[22px]">
    <ChartHeading eyebrow="ALL LEADS" title="Captured leads" titleId="leads-table-title" />
    <DataTable ... />
  </GlassCard>
</div>
```

### 10.2 Stat row + chart row + list/share row

```tsx
<div className="grid grid-cols-1 gap-[18px] min-[520px]:grid-cols-2 min-[1280px]:grid-cols-4">
  {items.map((item, index) => <StatCard key={item.label} {...item} delay={index * 60} />)}
</div>

<div className="grid grid-cols-1 gap-[18px] xl:grid-cols-3">
  <div className="min-w-0 xl:col-span-2">
    <LeadFlowCard data={overview} />
  </div>
  <ActivityRibbonCard
    hourly={overview.hourly}
    hourlyTotal={overview.hourlyTotal}
    busiestHour={overview.busiestHour}
    totalLeads={overview.totalLeads}
  />
</div>
```

### 10.3 Destructive confirmation with real API consequence

```tsx
<ConfirmDialog
  open={Boolean(pendingDelete)}
  onClose={() => setPendingDelete(null)}
  onConfirm={handleDelete}
  title="Delete campaign?"
  description={
    pendingDelete?.leadCount
      ? `${pendingDelete.leadCount} leads are attached; campaigns with leads can't be deleted.`
      : `Delete “${pendingDelete?.name}”? This cannot be undone.`
  }
  confirmLabel="Delete campaign"
  tone="danger"
  loading={deleting}
/>
```

### 10.4 Lead table cell composition

```tsx
{
  key: "lead",
  header: "Lead",
  sortable: true,
  render: (lead) => (
    <span className="flex items-center gap-3">
      <Avatar name={getLeadName(lead.data)} size="sm" />
      <span className="min-w-0">
        <span className="block truncate text-[13px] font-semibold">{getLeadName(lead.data)}</span>
        <span className="block truncate text-[12px] text-[var(--text-faint)]">
          {String(lead.data.email ?? "—")}
        </span>
      </span>
    </span>
  ),
}
```

---

## 11. Workspace patterns

### 11.1 Public capture form (`/f/[campaignId]`, `/f/q/[token]`)

- **Shell:** `PublicFormShell` renders `<main className="public-page">` with `AuroraLayer lower opacity={0.42}`, a brand header (`BrandMark` + "LEAD CAPTURE ENGINE / Admissions events") and a dark glass `.public-layout` (two columns: media panel + form panel). The left `.public-media` plays `/media/students-zoom.mp4` muted/looping through `MediaVideo` (cross-fades two videos, poster `/media/students-zoom-poster.jpg`, `aria-label="Students studying together on campus"`) with the gradient caption "Grow into a better version of yourself." The right `.public-panel` holds the white `.public-card`, the sole light surface in the system.
- **Form view:** Eyebrow `PUBLIC FORM`, campaign name as `h1`, intro "Fill in your details below." with required-field asterisk note, then fields in `.public-form-fields` (single column below 640 px). Submit button uses `.public-submit` blue→cyan gradient, shows "Sending…" while in flight and an inline `role="alert"` form error above it. Optional cached-copy note ("Offline — showing the saved copy of this form.") and an outbox banner (`role="status"`) listing waiting/attention counts with "Retry now" / "View pending".
- **Load states:** `PublicFormSkeleton` ("Loading form", `aria-busy`); missing ("FORM UNAVAILABLE / This form isn't available"); paused ("QR CODE PAUSED / This QR code is no longer active"); offline first load (`OFFLINE` message + Retry); network error ("CONNECTION PROBLEM / Couldn't load this form" + `role="alert"` detail + Try again). 404 and 410 from the public API map to missing/paused while cached form definitions are read from IndexedDB (`fromCache`).
- **Submission states:** success card ("RESPONSE RECEIVED", `role="status"`, "Sent", campaign name, focused `tabIndex={-1}` heading, `CelebrationLottie` float + burst with `aria-hidden`, reduced-motion stops on a frame); queued card ("WAITING TO SEND / Saved on this device", Sending… vs Waiting to send indicator, queued count when > 1, privacy note "Your details stay on this device until the server confirms them.", Retry now, Submit another response); needs-attention card (`role="alert"`, "NOT SENT YET / Your response needs attention", stored `lastError`, attention count, "Review details", Submit another response).
- **Offline outbox and PWA:** `lib/offline/db.ts`, `outbox.ts`, `sync.ts` and `sync-core.ts` persist pending submissions under a `client_uuid` and retry through `submitLeadOnce` (`sync-start`, `sync-attempt`, `sync-queued`, `sync-needs_attention`, `sync-confirmed`, `sync-end` events). Foreground sync triggers on mount, `online`, `visibilitychange` (when visible) and a backoff timer. `src/sw/public-sw.ts` (bundled by `scripts/build-sw.mjs` to `public/f/sw.js`) is scoped to `/f/` with two caches (`lce-public-shell-v1`, `lce-public-assets-v1`); it caches `/f/` pages, static assets and non-`.mp4` `/media/` files, and **never** caches `/api/`, `/dashboard`, `/login`, `/f/sw.js` or `.mp4`. The worker registers a Workbox Background Sync queue (`workbox-background-sync:lce-lead-outbox`) as a best-effort wake-up trigger; no lead payloads are stored in the Workbox queue — the app IndexedDB outbox remains the durable PII store. On sync the worker runs `runOutboxSyncCore` and broadcasts outbox changes through the `lce-outbox-sync` BroadcastChannel; unsupported Background Sync falls back to foreground sync. The form primes `CACHE_URLS` after registration; registration failures are non-fatal and fall back to network.

### 11.2 QR Codes workspace (`/dashboard/qr`)

- **Header and summary:** `PageHeader` overline `QR CODES`, title "QR Codes", subtitle "Every campaign QR code, stored for re-download, with the leads each one brought in.", `LivePill` + primary "Print current QRs" (disabled with `aria-describedby` hint when no active current codes or while variants are pending). `QrSummaryStrip` renders three cells: "Campaigns with QR codes / Across all campaigns", "Stored QR codes / Including paused versions", "Leads via QR / All QR codes".
- **Per-campaign groups:** `QrCampaignGroup` is a glass section per campaign with heading, created date, "Open campaign", "New QR code". It splits `qrCodes` into the primary card (`QrCurrentCard`) and history rows (`QrHistoryRow`). Current card shows label, Active/Paused pill, `Current` accent badge, created date, "Leads via this QR" + last lead, public URL, "View leads" link (`/dashboard/leads?qrCodeId=…`), paused note "Paused — new scans will not open the form.", and actions. History row shows compact tile, label, Active/Paused pill, created date, lead count/last lead, URL, same paused note, and history actions (including "Make current" when active and not primary, Pause/Reactivate, View leads).
- **Stored artifacts:** `QrTile` loads the authenticated stored artifact blob (never generates a QR in the browser) with a skeleton ("Loading QR image for …"), ready image, or error group "QR image unavailable for …" with Retry (`QrTile` small variant for history). `QrActions` exposes Download PNG, Print sheet (disabled when paused or artifact not ready, with tooltip explaining why), Copy link, Open form (link for active; disabled button + reactivate note for paused), Make current (history only), Pause/Reactivate.
- **Lifecycle dialogs:** `QrCreateDialog` is a Modal "New QR code" (`For {campaign}`), Label default "Main QR" / "QR code N" (1–80 chars, validation/role alert), checkbox "Make this the current QR" default true with note that older codes stay stored and active. Pause/Reactivate use `ConfirmDialog` explaining real consequences: pausing stops new scans from opening the form but keeps the code stored/downloadable and leads attributed, and if it is current another active code becomes current automatically; reactivating re-opens new scans and becomes current only if none exists.
- **Print:** `QrPrintSheets` renders one hidden print-only `.qr-print-sheet` per current active QR (`PUBLIC FORM QR` kicker, campaign name, label, 240 px stored QR image, "Scan to open the public form", URL). Printing waits for sheet images (`waitForPrintImages`) then calls `window.print()`; failures raise a toast. Print layout is isolated with CSS `@media print` (see §8).

### 11.3 Campaigns and campaign detail (`/dashboard/campaigns`, `/dashboard/campaigns/[id]`)

- **Campaigns:** `PageHeader` overline `CAMPAIGNS`, title "Campaigns", subtitle "Create a campaign and manage the ones you've launched.", created count + `LivePill`. `CampaignWorkflowCard` (`#create-campaign`) is the create form: campaign name 1–200, "Create campaign", success panel "CAMPAIGN READY / Campaign created" with "Open campaign" and "Create another"; direct loads to `#create-campaign` scroll/focus it. `CampaignFlowDiagram` is explicitly labelled an illustrative workflow. Empty state "No campaigns yet".
- **Campaign cards:** `CampaignCard` shows name (link to detail), created date, stored primary QR thumbnail (loading/error/retry state), lead count (skeleton/error/retry with `aria-label`s), Copy link (toast), Download QR, "Open campaign" and Delete. Delete opens `DeleteCampaignDialog`: with leads present it shows the non-dismissible-feeling info Modal "Campaign can't be deleted"; with zero leads it shows `ConfirmDialog` tone danger "Delete campaign?".
- **Campaign detail:** `CampaignDetailView` has loading (`CampaignDetailSkeleton`), not-found ("Campaign not found / This campaign isn't available"), and error ("Campaign unavailable" + Retry) states. Ready view has breadcrumb, title, created/updated dates, `CampaignRenameCard` (SETTINGS "Campaign details", name input, "Save name" disabled until dirty, lead count skeleton/error/retry, Danger zone delete button with hint), `CampaignQrPanel` (glow SHARE "Share this campaign", stored primary QR tile with loading/empty/error/retry, public URL, Copy link, Download QR, Open form, print current QR), and `CampaignFormEditor` plus `CampaignFormPreview`.
- **Form editor:** dynamic field rows with move up/down, remove (minimum 1 field), Label, Field key (pattern + unique validation), Type select, Required checkbox, Options textarea (one per line for select), "Add field", Saved/Unsaved changes badge, helper note that schema changes never retro-apply to stored leads, "Discard" and "Save form". `CampaignFormPreview` is a light public-form-styled canvas ("Public form preview", "Not connected to a live form") that updates live as fields change; the preview is non-interactive.

### 11.4 Analytics workspace (`/dashboard/analytics`)

- **Filters in URL:** `parseAnalyticsQuery`/`serializeAnalyticsQuery` keep `range`, `from`, `to`, `campaign`, `granularity` in the query string. `AnalyticsFilters` provides Date range `SegmentedControl` (This month, This year, Last 12 months, All time, Custom range; custom shows From/To date inputs with inclusive-local-timezone hint and `role="alert"` order/missing errors), Campaign `Select` (All campaigns + campaigns, "Unavailable campaign" when a URL campaign no longer exists), active count, "Updating…" status, and "Clear filters".
- **Cards:** `AnalyticsKpis` renders KPI `StatCard`s (Total leads with campaign/range context, Leads this month, Leads this year, Campaigns created, Avg leads per campaign, Hot lead share, Conversion rate) as `—` when not computable. `AnalyticsTrendCard` (LEAD TREND "Leads over time") is independent of the date-range filter, with Monthly/Yearly/Daily `SegmentedControl` and window note; `AnalyticsArrivalSection` (WHEN LEADS ARRIVE: "Arrivals by weekday", "Hourly activity"); `AnalyticsCampaignCards` (CAMPAIGNS: "Campaign performance" rank bars that select a campaign, "Campaigns created"); `AnalyticsScorePipelineCards` (SCORES "Score distribution", PIPELINE "Status pipeline"); `AnalyticsProfileSection` (PROFILE breakdowns with "No profile data yet" empty state). Charts use `ChartCard`/`EmptyChart`.
- **States:** `AnalyticsSkeleton` on first load; "Couldn't load analytics" error card with Try again; refresh errors keep last data and show a `role="alert"` banner with Retry; zero-lead range shows a `role="status"` note + "Clear filters" when filters are active. When the 5,000-lead snapshot cap is hit, show "Showing overview for the most recent 5,000 leads."

### 11.5 Export workspace (`/dashboard/export`)

- **Header and states:** `PageHeader` overline `EXPORT`, title "Export leads", `LivePill`, subtitle "Download a complete Excel workbook of every lead captured for a campaign.", actions "View leads" + "Refresh". First load uses `ExportSkeleton`; fetch failure shows "Could not load campaigns" with Try again; zero campaigns shows "No campaigns to export" with "Go to Overview"; refresh error with existing data shows a `role="alert"` error card with Retry.
- **Export workbook card:** EXPORT WORKBOOK "Leads to Excel" + `.xlsx` badge, description that every response field is included in campaign form order, Campaign `Select` (All campaigns + each campaign), and nested "LEADS IN EXPORT" panel (skeleton while counting, number, zero note "No leads in this selection yet. New arrivals will increase this count live.", `role="alert"` count errors). "Download Excel" is disabled while loading/downloading/zero, shows "Preparing Excel file…" while busy, and the footer states "Generated on the server with ExcelJS. Full dataset, no row limit." Download errors appear inline and via toast; 401 clears token and redirects to login.
- **Export details card:** SUMMARY "Export details" lists Format (`Excel (.xlsx)`), Scope, Rows, Columns (count of response fields), Campaign created (`—` when all campaigns), and notes "Includes every submitted form field."
- **Workbook layout card:** INCLUDED COLUMNS "Workbook layout" with column-count badge and response columns in form order ("FORM RESPONSES") only. The server workbook matches this: submitted form fields only, with no appended system columns.

### 11.6 Leads and QR attribution

- **QR filter:** `LeadsFilters` shows a `QR: {label}` chip (`leads-qr-chip`) with a labelled clear control when `qrCodeId` is in the URL; `LeadsView` resolves the label from `/api/qr-codes` so shared links and QR workspace "View leads" land on the filtered table. Clearing/updating filters removes the parameter.
- **Row source line:** in the lead row, the campaign cell renders `.leads-source-line` with a dot and `QR · {qrLabel}` when the lead has a `qrCodeId`; `LeadDrawer` shows a `QR code` badge plus the label in the lead detail drawer. QR attribution is display/filter metadata only; it never changes lead data.
- **Workspace states:** Leads keeps the standard search/date/score/status filters plus QR, live-arrival patching, Export `.xlsx` action, `LeadsSkeleton` first load, "No leads yet" vs "No leads match these filters" empty states, and 401 redirect handling.

---

## 12. Governance

1. **Tokens first.** New colours, radii, shadows, z-layers or motion values go into `:root` in `globals.css` with a documented use; components consume tokens/classes. Public-form tokens are scoped under `.public-page` / `.public-card` as `--pub-*`.
2. **Primitive extraction.** If a pattern appears in two views, move it to `components/ui` (or `components/charts` for charts) and export it from the folder `index.ts`.
3. **No new UI dependencies** without approval. The locked stack is Tailwind v4, `clsx`, `tailwind-merge`, `class-variance-authority`, `recharts`, `lucide-react`, `qrcode`, `lottie-web`, `socket.io-client`. CSS motion is sufficient; no framer-motion or ApexCharts. Offline uses a custom service worker bundled with esbuild, an IndexedDB outbox as the durable store, and `workbox-background-sync` only as a best-effort sync wake-up trigger (no Workbox routing or precaching).
4. **No backend invention.** Primitives render real API shapes; if a feature needs a missing endpoint (status editing, scoring rules, backups), stop and flag it rather than adding a mock route or fake control. The Excel export endpoint exists (`GET /api/leads/export`) and the client downloads the server-generated workbook; do not add a second client-side export path.
5. **Visual regression gate.** Any change to tokens/components must pass `npm run typecheck -w @lead-capture/web` and `npx eslint .` inside `apps/web`, then be checked in the browser at desktop and mobile widths with the real API/dev database across all workspaces: Overview, Leads, Campaigns, Campaign detail, Analytics, QR Codes, Export, and the public form (`/f/:campaignId` and `/f/q/:token`) including its offline/queued/success states and QR print sheet.
6. **Git.** Do not commit unless explicitly asked. Reference repos under `opensrc/` and `glassmorphism-reference/` are read-only references.

---

*End of design system — Lead Capture Engine v2.0.*
