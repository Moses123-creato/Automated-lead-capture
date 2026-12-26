# Lead Capture Engine — Design System

Version 1.0 · Gate 2 deliverable · Source of truth: `design-master-spec.md` §6, §8–§11, §13

This document describes the **Midnight Aurora** design system used by the Lead Capture Engine admin dashboard. It covers the tokens, primitives, chart components, shell patterns, accessibility rules and usage guardrails. Every component is built from the real API/DB/Socket.IO contracts; the design system never introduces mock data, decorative controls or dead links.

---

## 1. Principles

1. **Dark only, one visual voice.** Near-black foundation (`#04060b`), frosted glass surfaces, restrained blue/cyan accents and a green/cyan Aurora rising from the bottom of the viewport. There is no light theme or theme toggle in v1.
2. **Glass is structure, not decoration.** The outer glass card carries blur, a hairline border, an inner top highlight and a soft depth shadow. Nested content uses non-blurred `GlassPanel` insets so blur is never stacked beyond two layers.
3. **Data is the hero.** Numbers use tabular figures, labels stay muted, and colour is reserved for meaning (score, status, deltas, connection state). Cards never display invented values.
4. **One type family.** Montserrat is self-hosted from `apps/web/src/app/fonts` via `next/font/local` → `--font-montserrat`. No Google Fonts network requests.
5. **Motion explains state.** Short 120–320 ms transitions with `cubic-bezier(0.22, 1, 0.36, 1)`; `.rise` entrance stagger at 50–60 ms per card; live arrivals flash once for 1.6 s. Reduced motion is respected globally.
6. **Real icons only.** Named `lucide-react` imports. No emoji, no hand-drawn SVG icon paths. The brand tile uses `ScanLine` as the placeholder glyph.
7. **Primary action is pure white.** Per the final visual direction, `.btn-primary` is a flat pure-white button with black text — no gradient. Accent gradients are reserved for the brand tile, active nav bar/rail, chart fills and selected segmented states.
8. **Accessible by default.** Visible cyan focus ring, semantic landmarks, chart `role="img"` summaries, focus-trapped overlays and ≥ 40 px touch targets.

---

## 2. File map

| Layer | Location | Contents |
| --- | --- | --- |
| Tokens + utilities | `apps/web/src/app/globals.css` | `:root` tokens, typography, glass, buttons, fields, badges, shell, overlays, motion, responsive and reduced-motion rules |
| UI primitives | `apps/web/src/components/ui/` | Barrel: `index.ts` — Glass, Button, Badge, Badges, PageHeader, StatCard, ChartCard, SegmentedControl, FormFields, Modal, Drawer, ConfirmDialog, Toast, Skeleton, EmptyState, Avatar, Tabs, CopyButton, DataTable, BrandMark |
| Charts | `apps/web/src/components/charts/` | `index.ts` barrel — `ActivityRibbon`, `ActivityRibbonCard`, `LeadFlowChart`, `ScoreDonutChart`, `PipelineBars`, `CampaignRankBar`, `ProfileBreakdownBars`, `CampaignsCreatedChart`, `ArrivalPatternChart` |
| Shell | `apps/web/src/components/layout/` | `DashboardShell`, `Sidebar`, `Topbar`, `MobileDrawer`, `AuroraLayer`, `PagePlaceholder` |
| Aurora engine | `apps/web/src/components/background/Aurora.tsx` | Vendor-supplied React Bits WebGL2 Aurora; do not rewrite its pointer/physics logic |
| Utilities | `apps/web/src/lib/` | `api.ts`, `auth.ts`, `format.ts`, `overview.ts`, `realtime.ts`, `cn.ts`, `useMediaQuery.ts` |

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
| `Sidebar` | Detached floating glass panel (260 px, 76 px collapsed rail, 14 px inset). Brand lockup (`BrandMark` + "Lead Capture Engine" + "LCE · Admissions"), exactly five real nav routes (Overview, Leads, Campaigns, Analytics, QR Codes) using `nav-item` + `data-active` + 3 px gradient rail + cyan active icon, collapse toggle, signed-in admin email and Sign out. No fake badges/counts. |
| `Topbar` | Sticky glass bar (68 px): mobile hamburger (`icon-btn`, `< lg`), route-derived section title/breadcrumb (`Campaigns / Campaign detail` on detail route), `LivePill`, today's date (`formatToday`), admin initials avatar. No fake search, notifications or theme controls. |
| `MobileDrawer` | Off-canvas left glass navigation for `< 1024px`: scrim, 300 px panel, focus trap, Esc close, body scroll lock, focus restoration, `onNavigate` closes after click. Safe-area padding is handled by the panel CSS. |
| `AuroraLayer` | Fixed full-viewport background layer (`z-index: var(--z-aurora)`, `pointer-events: none`) containing a radial fallback gradient + bottom-rising `.aurora-wrap` and the WebGL2 `Aurora` canvas (`opacity 0.55`, lower variant `opacity 0.4` for login). Mounted once per shell/login page. |
| `PagePlaceholder` | Honest Gate 1 placeholder for unfinished routes (Leads, Campaigns, Campaign detail, Analytics, QR Codes) using `PageHeader` + `GlassCard`, with a Back to Overview link. Replaced by real workspaces in Gate 3. |

Layout constants: sidebar 260 px (collapsed 76 px), sidebar inset 14 px, main left offset `calc(sidebar + inset)` = 274 px (90 px collapsed), topbar 68 px, page container max 1440 px with 28 px gutters (16 px mobile), content z-index 10 above Aurora z-index 0. Sidebar is hidden below 1024 px and the mobile drawer takes over.

Aurora rules: mount once; keep `pointer-events: none` and `aria-hidden`; the canvas never blocks navigation or text selection; reduced-motion users get a static first frame (the Aurora component checks `prefers-reduced-motion` and disables intro/motion/pointer interaction, and CSS animations collapse to 0.001 ms). Only the `AuroraLayer` wrapper controls size/opacity/placement; do not edit physics constants in `background/Aurora.tsx`.

---

## 7. Loading, empty and error states

| State | Pattern | Reference |
| --- | --- | --- |
| Route loading | Route-level `loading.tsx` renders skeleton blocks in the same glass card grid as the final page; `OverviewSkeleton` mirrors header, KPI, chart, list and Share card dimensions with `.skeleton` blocks and `aria-busy`/label. | `app/dashboard/loading.tsx`, `components/loading/OverviewSkeleton.tsx` |
| Shell boot | Centered `ShellBoot` skeleton lines with `aria-busy="true" aria-label="Loading dashboard"`. | `DashboardShell.tsx` |
| Client data fetching | Keep the previous data visible during refresh; show the skeleton only on first paint when no snapshot exists. Abort stale requests with `AbortController` + request id guard. | `OverviewView.tsx` |
| Empty data | Honest message + next real action (`Onboarding` when no campaigns exist; `EmptyChart` inside cards when charts have no data; card-level hints like "New leads land in 'New'"). | `Onboarding`, `EmptyChart`, `Onboarding` |
| API error | Inline `.glass.error-card` with `TriangleAlert` chip, plain-language title + API message, and a real "Try again" button; session errors use the dedicated session card. Never swallow errors into empty states. | `OverviewView.tsx`, `DashboardShell.tsx` |
| Unauthorized | Any `401` clears `lce.token` and `router.replace("/login")`; protected dashboard routes redirect unauthenticated users to `/login`. | `OverviewView.tsx`, `DashboardShell.tsx` |
| Truncated data | Show a `.glass-panel` status note ("Showing overview for the most recent 5,000 leads.") when the snapshot cap is reached. | `OverviewView.tsx`, `lib/api.ts` |

---

## 8. Accessibility and responsiveness

- **Landmarks:** `<nav aria-label="Main navigation">` in the sidebar, `<main>` for page content, `<header>` for page/topbar, one `h1` per page, `h2` card titles, `h3` sub-sections.
- **Keyboard:** every interactive element is a real `<button>`, `<a>` or form control; custom controls (`SegmentedControl`, `Tabs`, `Modal`, `Drawer`, `MobileDrawer`) implement arrow-key navigation and/or focus trapping; Escape closes overlays; focus returns to the trigger on close.
- **Focus ring:** 2 px cyan outline at 2 px offset on all `:focus-visible` targets. `Recharts` wrapper/surface/sector/rectangle focus outlines are removed only because charts are exposed as a single `role="img"` summary with an accessible label; provide a visible data summary/legend for detail.
- **Contrast:** body text and muted text are checked against glass; fact labels use `--text-muted` or `--text-faint` only for non-critical metadata. Accent body copy uses lighter inks (`#8be8ff`, `#b7c8ff`, `#cbbdff`, `#6ff0bc`, `#ffd28f`, `#ff9aae`).
- **Touch targets:** icon buttons are 40×40 px (`IconButton` md / `.icon-btn`), buttons min-height 40 px, nav rows 44 px, checkboxes wrapped in 44 px rows. Mobile topbar/page containers include `env(safe-area-inset-*)`.
- **Responsive breakpoints:** `< 1024px` → sidebar hidden, mobile drawer + hamburger; `< 768px` → drawer full width, toast stack full width, QR tile 140 px; KPI grid 1 col below 520 px, 2 cols 520–1279 px, 4 cols ≥ 1280 px; card rows stack 1 col on mobile and expand to 3 columns at `xl`.
- **Reduced motion:** `@media (prefers-reduced-motion: reduce)` collapses all animation/transition durations, disables `.rise`, `.feed-row-flash`, `.skeleton` shimmer and live-dot breathing, removes `.glass-interactive:hover` translate, and Aurora disables its animation/pointer response. Charts pass `isAnimationActive={!reducedMotion}` via `usePrefersReducedMotion()`.
- **Semantic charts:** every chart wrapper has `role="img"` + `aria-label` (e.g., "Leads over time for the last 14 days: 42 leads, peak of 9 on 18 Dec."), empty text, and donut legend values as real text.

---

## 9. Usage rules and do/don't gallery

### 9.1 Content and states

| Do | Don't |
| --- | --- |
| Show real API values, including honest zeros and `—` when no comparison exists. | Hard-code sample metrics, fake counts, lorem ipsum, or fake "live" state. |
| Keep the five real nav routes; mark unfinished workspaces with `PagePlaceholder` and explain why. | Add dead links, decorative buttons, fake filter controls or unbacked status editing. |
| Show "Unscored" for `score: null` and "Scoring not configured yet" for all-unscored data. | Colour unscored leads as hot/warm/cold or invent a scoring formula in UI. |
| Render a real next step in empty states ("Create your first campaign", "Open form"). | Auto-seed demo leads or suggest mock data. |
| Keep PII in the lead detail drawer only; truncate/avoid unnecessary PII in lists. | Dump full form responses into feed rows or logs. |

### 9.2 Colour and surface

| Do | Don't |
| --- | --- |
| Use `.glass` for outer cards and `.glass-panel` for nested insets. | Nest blur-on-blur or put `.glass` on every small element. |
| Use pure-white `.btn-primary` with black text for the single main action on a view. | Use the white/gradient primary style for Cancel, secondary actions, or multiple primaries in one row. |
| Reserve score/status colours for their semantic badges, dots and chart segments. | Colour body copy in accent/status colours that fail contrast on glass. |
| Use `variant="glow"` for one focal card (Share). | Glow multiple cards or use glow to indicate clickability. |
| Keep icon chips 38 px, rounded-12, tinted bg + matching border + semantic icon. | Invent custom SVG icons, use emoji, or mix stroke weights. |

### 9.3 Typography and numbers

| Do | Don't |
| --- | --- |
| Use Montserrat locally and tabular figures for every KPI, count, percent and chart axis. | Load Google Fonts, use a second family, or set numbers in proportional figures. |
| Use `.eyebrow` uppercase overlines and one `h1` per page. | Use multiple `h1`s, skip heading levels, or use uppercase for long prose. |
| Keep meta/helper copy at 12–13 px muted/faint and body at 14–14.5 px. | Shrink dashboard chrome below 11 px or use `--text-faint` for critical instructions. |

### 9.4 Motion

| Do | Don't |
| --- | --- |
| Stagger `.rise` on cards (50–60 ms) and keep durations ≤ 320 ms. | Animate every element on the page or use long/bouncy entrances. |
| Flash a live arrival once (1.6 s) and stop. | Loop attention animations on data rows or pulse constantly. |
| Respect reduced motion in CSS, Aurora and Recharts. | Ignore `prefers-reduced-motion` or force animations via inline styles. |

### 9.5 Overlays and forms

| Do | Don't |
| --- | --- |
| Trap focus, close on Esc/backdrop, restore focus and lock scroll for Modal/Drawer/MobileDrawer. | Render overlay content without `role="dialog"`/`aria-modal` or leave background scroll active. |
| Use `ConfirmDialog` with the real consequence for destructive actions (e.g., campaign with leads cannot be deleted). | Use `window.confirm`, hide destructive actions behind icon-only buttons without labels, or delete without confirmation. |
| Keep labels visible above glass inputs and put validation errors under the field with `role="alert"`. | Use placeholder-only labels or rely on toast for field errors. |
| Show loading state on submit and disable duplicate submits. | Close the modal before the request resolves or allow double submission. |

### 9.6 Components and code

| Do | Don't |
| --- | --- |
| Import named lucide icons and Recharts pieces; import primitives from `@/components/ui`. | Import whole libraries or copy styles inline when a token/class exists. |
| Add new tokens to `:root` first, then consume them. | Hard-code new z-indexes, colours or radii in one-off components. |
| Keep chart tooltips on `GlassTooltip`, chart cards on `ChartCard`, and page headers on `PageHeader`. | Restyle Recharts defaults or recreate card headers ad hoc. |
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

## 11. Governance

1. **Tokens first.** New colours, radii, shadows, z-layers or motion values go into `:root` in `globals.css` with a documented use; components consume tokens/classes.
2. **Primitive extraction.** If a pattern appears in two views, move it to `components/ui` (or `components/charts` for charts) and export it from the folder `index.ts`.
3. **No new UI dependencies** without approval. The locked stack is Tailwind v4, `clsx`, `tailwind-merge`, `class-variance-authority`, `recharts`, `lucide-react`, `qrcode`, `socket.io-client`. CSS motion is sufficient; no framer-motion or ApexCharts.
4. **No backend invention.** Primitives render real API shapes; if a feature needs a missing endpoint (status editing, export flow, scoring rules), stop and flag it rather than adding a mock route or fake control.
5. **Visual regression gate.** Any change to tokens/components must pass `npm run typecheck -w @lead-capture/web` and `npx eslint .` inside `apps/web`, then be checked against the Overview page at desktop and mobile widths with the real API/dev database.
6. **Git.** Do not commit unless explicitly asked. Reference repos under `opensrc/` and `glassmorphism-reference/` are read-only references.

---

*End of design system — Lead Capture Engine v1.*
