# Product Brief — Lead Capture Engine

A QR-driven lead capture and live admissions dashboard for student recruitment events.

> This brief describes **what the product is, who it is for, how it works, and how it should look and feel** — not the technology stack. Use it to design and generate the UI: screens, components, states, copy, and visual direction.

---

## 1. Product summary

**Lead Capture Engine** turns a QR code into a live stream of qualified admission leads.

At university fairs, open days, and recruitment events, a prospective student scans a QR code at the booth, fills in a short mobile form, and submits. Even with poor or no network at the venue, the submission is captured and delivered. On the admissions team's dashboard, the new lead appears instantly — no refresh, no polling, no waiting for a spreadsheet to be emailed back. The team can search, filter, score, and export the exact list they need as a real spreadsheet at any moment.

One product, two faces:

| Interface | Who uses it | What it does |
| --- | --- | --- |
| **Public form** | Prospective students at an event | Mobile-first, fast to complete, works offline, one-tap consent |
| **Admin dashboard** | The admissions team (single admin account) | Live lead feed, stats, search & filters, campaign & QR management, spreadsheet export |

**One-liner:** *Scan. Submit. Watch leads arrive live.*

---

## 2. The problem it solves

Admissions teams collect prospect details at events with paper forms, clipboards, shared spreadsheets, or third-party form tools that route data through a middleman. The result:

- **Leads get lost or delayed** — paper forms are re-typed days later; spreadsheets are emailed around.
- **Venue connectivity is unreliable** — forms fail on bad signal and visitors walk away.
- **Nobody knows the live picture** — how many leads came in today, which campaign is performing, who is a hot prospect.
- **Data hygiene is poor** — duplicate submissions from retries, missing consent, malformed emails, inconsistent country/course entries.
- **Exporting is manual** — leads live in one place, the CRM needs them in another.
- **The booth has no self-serve setup** — every new event means rebuilding the form from scratch.

Lead Capture Engine removes the middleman and fixes all six: the form is generated for each campaign, capture survives bad connectivity, data lands clean and deduplicated, and the dashboard is live.

---

## 3. Who it is for

### Primary user — Event visitor (prospective student)
- Teenagers and young adults on a noisy, bright expo floor or campus fair.
- Often on a phone, one-handed, mid-conversation, with a friend or parent nearby.
- Has a couple of minutes, not ten. May be on patchy mobile data.
- Needs a short, clear, trustworthy form with large touch targets and obvious progress.

### Primary user — Admissions admin
- Manages events and campaigns; possibly the only person using the dashboard.
- Sets up campaigns and QR codes before/at an event, watches submissions come in during the day, cleans up and exports afterward.
- Cares about: how many leads today, which campaign, how hot the lead is, searchable history, and a clean export for follow-up.

### Environment
- **Event floor:** mobile phones, bright lighting, distracted users, shared Wi-Fi or overloaded cellular.
- **Admin desk:** desktop-first, used across a full admissions cycle — many events, growing lead volume over time. This is not a one-off event tool; it travels with the team to repeated fairs and open days.

---

## 4. Product principles

1. **Zero setup to start** — a new campaign arrives pre-built with a sensible admissions form and its QR code ready. The admin never types field definitions to get going; editing is optional.
2. **Capture never fails a visitor** — submission is accepted instantly, online or offline, and synced automatically when the connection returns. Retries never create duplicates.
3. **Live means live** — a new lead shows up on the dashboard as it happens, with no refresh and no polling.
4. **No middleman** — data flows directly from the visitor's form into the team's own system and out to a native spreadsheet on demand. No third-party sheet, no email relay.
5. **Clean data by default** — validation happens before a lead is accepted; consent is explicit; one person who submits twice is still one lead.
6. **Fast at the booth** — the public form is light, mobile-first, and usable on poor signal.
7. **Built to grow** — the product must feel calm at 50 leads or 50,000: fast search, real-time updates, dismissible notifications, no clutter.
8. **Quiet confidence** — the interface should feel like a premium instrument: glassy, focused, calm, never gimmicky, never screaming for attention.

---

## 5. The core journey

### Journey A — Run a campaign at an event
1. Admin signs in and opens the dashboard.
2. Admin clicks **New campaign**, names it (e.g. "Nairobi Open Day 2026"). The system creates it with the default admissions field schema and generates a QR code pointing to that campaign's public form.
3. Admin shows or prints the QR code at the booth.
4. Visitor scans the QR code → the campaign's public form opens on their phone.
5. Visitor fills the fields, ticks consent, taps **Submit**.
   - **Online:** the form confirms instantly and closes/clears; the lead is saved.
   - **Offline:** the form confirms instantly ("saved, will send when you're back online"), stores it on the device, and sends it automatically when connectivity returns. The visitor never sees an error.
6. On the admin dashboard the new lead appears at the top of the live table, a stats card increments, and a subtle toast/notification marks the arrival.
7. Admin searches or filters the table at any point (by campaign, date range, score, status, or free-text across anything).

### Journey B — Follow up after the event
1. Admin filters to a campaign, date range, or a score (e.g. "hot leads from yesterday").
2. Admin clicks **Export** → a real `.xlsx` file is generated from the live data: either the full list or exactly the current filtered view.
3. Admin opens the file in Excel, Google Sheets, or LibreOffice — clean headers, readable rows, properly typed columns.
4. Admin uses the lead list for outreach.

### Journey C — Tune the form
1. Admin opens a campaign and edits its fields: rename labels, change types/options, mark required, reorder, add or remove fields.
2. Changes apply to the form from that point on. Existing lead records keep the data they were captured with — nothing previously collected is rewritten or lost.
3. The public form at that campaign's URL immediately reflects the new definition.

### Journey D — Replay of an offline submission
1. Visitor submits while offline; the outcome looks successful to them.
2. Their phone regains connectivity (later same day or next day).
3. The queued submission sends automatically in the background.
4. If it already reached the server on an earlier attempt, the server recognizes it and does not create a second lead.
5. The dashboard shows the lead once. If the visitor had already submitted in person, there is still only one record.

---

## 6. What's in the product (v1)

### 6.1 Public form (mobile-first)
- Lives at a shareable campaign URL and is reached by scanning the campaign QR code.
- Renders **dynamically** from the campaign's field definition (fields, order, required flags, options).
- Unauthenticated — no login, no account, no app install.
- One screen, grouped logically, sticky/threshold submit button, big touch targets, native mobile pickers for dates and selects.
- Inline, clear validation messages; consent checkbox is mandatory before submit.
- States: loading the form, form ready, field errors, submitting, success confirmation, already-submitted / duplicate replay, offline-queued confirmation, sync-in-progress/complete (subtle), offline-queued-but-still-pending.
- Reflects the campaign's name and the institution's identity (logo/name if provided); otherwise neutral.
- Remembers nothing after a successful submit other than showing confirmation.

### 6.2 Default campaign field schema
New campaigns ship with these ten fields in this order (all editable later):

| # | Field label | Type | Required | Options / notes |
| --- | --- | --- | --- | --- |
| 1 | First name | Text | Yes | |
| 2 | Last name | Text | Yes | |
| 3 | Date of birth | Date | No | Must not be in the future |
| 4 | Email address | Email | Yes | Validated format |
| 5 | Country | Text | No | Free text |
| 6 | Course of study | Text | No | Free text |
| 7 | Program | Select | No | **Bachelor's, Master's** — the qualification being applied *for* |
| 8 | Level of education | Select | No | **Secondary school certificate, Diploma, Bachelor's, Master's** — the qualification already *held* |
| 9 | Academic referee | Text | No | |
| 10 | Consent | Checkbox | Yes | "I agree that my details may be stored and used to contact me about admission." |

Notes:
- **Program** and **Level of education** are deliberately separate dropdowns. Their overlapping values are intentional and must not be merged.
- Field types the form builder supports: **Text, Email, Date, Select (with options), Checkbox (boolean)**.
- Every field can be reordered, renamed, required/unrequired, given options, added, or removed per campaign.

### 6.3 Admin authentication
- One admin account for the whole deployment.
- Simple email + password sign-in screen, rate-limited/locked after repeated failures with a clear, calm error.
- Session persists across page reloads and expires after inactivity; the dashboard is fully gated.
- No public sign-up, no roles, no multi-user management in v1.

### 6.4 Live dashboard
The dashboard is split into two functional pages so each stays focused: **Overview** (the at-a-glance home with stats cards, live arrival feed, and quick actions) and **Leads** (the full workspace with the live table, search, filters, and export).

- **Top bar / sidebar:** product identity, current admin, sign out, primary action ("New campaign").
- **Stats cards (at a glance):** total leads, leads today, leads this month, hot leads, and a small trend/last-7-days indicator. Numbers update live as leads arrive.
- **Live leads table**, newest first: the core of the Leads page.
  - Columns: lead name/email, campaign, score, status, key profile fields, received time.
  - New leads prepend instantly with a subtle highlight/flash animation.
  - Row expands or opens a side panel/drawer with the full submitted data.
  - Pagination (or load-more) with explicit page size.
  - Connection indicator: "Live" when connected, "Reconnecting…" with gentle backoff, never a scary raw error; the table stays usable with whatever is loaded while reconnecting.
- **Search:** one field, case-insensitive, matches across all lead data fields and the campaign name.
- **Filters (combinable):**
  - Campaign (dropdown)
  - Date range (from/to)
  - Score: Hot / Warm / Cold
  - Status: New / Contacted / Qualified / Converted / Archived (pipeline states; default **New**)
  - Clear all / active filter chips.
- **Export:** "Export" opens a choice of **Export full list** or **Export current view (filtered)**, then downloads a `.xlsx` built from the live data. Show generating state and success toast.
- **Empty states:** no leads yet (invite the admin to create a campaign / share the QR); no results for filters (offer clear filters).

### 6.5 Campaign management
- **Campaign list:** cards or rows showing name, created date, lead count, score breakdown, and quick actions (open form, view QR, edit, delete).
- **New campaign:** single name field; on create, the default schema and a QR code are generated immediately. Clear "created" confirmation with the QR.
- **Campaign detail:**
  - **QR panel:** shows the QR code for the campaign's form URL; actions: download PNG, print (printable sheet with campaign name, institution, short "Scan to share your details" instruction), copy link, open form.
  - **Form editor:** drag/reorder field list; inline edit of label, type, required toggle, options; add field; remove field; live preview of the mobile form.
  - **Danger zone:** delete campaign — blocked with an explanatory dialog if the campaign already has leads (shows the lead count); only empty campaigns can be deleted.
- **Rule:** editing the schema never alters or deletes previously captured lead data.

### 6.6 Lead scoring
- Each lead carries a score badge: **Hot**, **Warm**, or **Cold**.
- Score is assigned automatically from the submitted field values (rules are deterministic and can be adjusted over time; a newly captured lead may briefly be unscored until rules run, displayed as "—" or "Unscored").
- Admins can filter by score; scores are visible on the table, in the detail drawer, in stats cards, and included as a column in exports. Manual override is a nice-to-have, not required in v1.

### 6.7 Spreadsheet export
- Native `.xlsx`, not CSV, not a link to an external sheet.
- Two scopes: **all leads** or **current filtered view**.
- Styled, readable header row; one row per lead; columns for core lead fields plus campaign, score, status, and received date/time.
- Generated on demand from current data (never stale), streamed so large exports don't freeze the browser.
- Loading, success, and failure feedback; a failed export never leaves a broken/partial file pretending to be complete.

### 6.8 Resilience and data integrity (behaviors the UI must reflect)
- **Offline-first submission** with a device-local outbox and auto-sync on reconnect.
- **Idempotent submissions** — one visitor submission creates exactly one lead, no matter how many times the request is retried or replayed.
- **Server-side validation** mirrors and extends the client: required fields, email format, valid select options, no future birth dates, unknown fields rejected, consent required.
- **Graceful real-time reconnect** on the dashboard with backoff and a visible-but-calm connection state.
- **Live arrivals never block or break submission** — if the live feed hiccups, leads still save and the table catches up.
- **Privacy-minded by default:** request logs never contain personal data; only IDs. (Product-level rule; surface in the UI as a privacy note on the form and consent copy.)

### 6.9 Analytics
A read-only reporting page that answers "how are we doing over time and across campaigns?" It is computed only from data the product actually captures: lead records (date, campaign, score, status, form field values) and campaigns (name, creation date, lead count). No invented metrics.

**Page-level controls**
- **Date range:** This month · This year · Last 12 months · All time · Custom (applies to every chart on the page).
- **Campaign:** All campaigns or one specific campaign.
- **Live badge:** charts refresh as new leads arrive; a small "Updated just now" timestamp.

**KPI summary row**
- Total leads (filtered range)
- Leads this month / this year
- Campaigns created (total, and in the selected range)
- Average leads per campaign
- Hot lead share (%)
- Conversion rate (% converted of total leads)

**Charts & breakdowns**
1. **Leads over time** — the hero chart. Toggle granularity: **Monthly** (last 12 months), **Yearly** (all years), **Daily** (last 30 days or selected range). Area/line or bar; hover tooltip with exact count for each month/year. Shows growth month-over-month and year-over-year.
2. **Campaign performance** — ranked horizontal bars: leads per campaign, each with count and share of total; top-performing campaign highlighted. Alongside it, **campaigns created over time** (bar chart or compact counter by month/year) so the admin sees how many campaigns have been made.
3. **Score distribution** — donut or stacked bar of Hot / Warm / Cold / Unscored, with percentages.
4. **Status pipeline** — New / Contacted / Qualified / Converted / Archived counts, plus conversion rate through the stages.
5. **Lead profile breakdowns** — derived from captured form fields when present:
   - Top countries (ranked list)
   - Top courses of study (ranked list)
   - Program split (Bachelor's vs Master's)
   - Level of education split
   - Each breakdown hides gracefully when its field has no data.
6. **Arrival pattern** — submissions by day of week and by hour of day (bar chart or heatmap) to show when leads peak during events.

**Behavior**
- Every chart works at zero data (friendly empty state) and with sparse data (shows counts, avoids broken or misleading axes).
- Chart colors follow the product palette; score/status colors stay consistent with badges elsewhere.
- Hover/focus tooltips and a simple data-table/legend equivalent for accessibility.
- No page-view, scan, traffic-source, device, funnel, revenue, or cohort metrics — the product does not collect that data. Do not show placeholder charts for them.
- Analytics is view-only in v1: no separate export from this page (spreadsheet export lives on Leads).

---

## 7. Lead record — anatomy

Every lead shown in the dashboard and export has:

| Attribute | Meaning |
| --- | --- |
| **ID** | Unique internal identifier |
| **Campaign** | The campaign the lead was captured under (name shown) |
| **Submission ID** | Client-generated idempotency key (not shown in main UI; may appear subtly in detail view) |
| **Data** | The map of field values defined by the campaign's schema at capture time |
| **Score** | `hot` · `warm` · `cold` · unscored |
| **Status** | `new` (default) → contacted → qualified → converted / archived |
| **Received at** | Timestamp of capture, newest first in the table |

Derived presentation:
- **Display name:** "First name Last name" from the data, falling back to email, then "Unnamed lead".
- **Score badge:** Hot = warm/red-orange signal, Warm = amber/gold, Cold = cool blue/slate, Unscored = muted neutral.
- **Status pill:** New = accent-tinted, Contacted = blue, Qualified = violet, Converted = green, Archived = neutral grey.
- **Relative time** ("2 min ago") with full timestamp on hover/expand.

---

## 8. The UI look (visual direction)

The product's look is **modern glassmorphism meets a precision instrument** — calm, dark, premium, and data-first. It should feel like a polished admissions command center, not a generic admin template.

### Mood
- **Dark luminous shell** — deep navy-to-charcoal gradient backdrop with subtle atmospheric color washes (indigo/violet/teal or electric-blue/cyan glows) drifting behind the content. Never flat black, never busy.
- **Frosted glass surfaces** — panels, cards, tables, modals, and inputs are translucent with background blur, crisp 1px light borders (white at low opacity), and soft inner highlights. Layered depth: the backdrop glows through the glass.
- **Quiet glow accents** — one refined accent color for primary actions, active states, live indicators, and focus rings. Glow is a signal, not decoration: reserve it for "live", "hot", primary CTA, and focus.
- **Space and composure** — generous padding inside glass cards, clear hierarchy between surface levels (backdrop → shell → card → raised element → floating overlay), rounded corners (16–24px on cards, 10–14px on controls, full pills for badges/status).
- **Data clarity first** — glass is the wrapper; legibility is non-negotiable. Text on glass uses high-contrast light tones; tables remain scannable with subtle row separation, aligned numeric columns, and generous row height.

### Typography
- **Montserrat** is the brand typeface for the entire product (public form and dashboard), using its full variable weight range.
- Headings: Montserrat SemiBold/Bold, tight tracking, confident sizes (stats numbers large and bold).
- Body: Montserrat Regular/Medium; labels and metadata in Montserrat Medium with a slight tracking; uppercase micro-labels only for overline/eyebrow use.
- Tables and inputs: Montserrat Medium at readable sizes; avoid monospace except for IDs/codes.

### Signature visual elements
- A **live status dot** with a gentle pulse next to "Live" and new arrivals.
- **Animated counters** on stats cards as new leads arrive.
- New table rows briefly glow/scan in with the accent tint before settling.
- The **QR panel** styled as a premium ticket/pass card with the QR crisp on a light inset tile, campaign name, and short instruction.
- A subtle noise/grain or radial light texture in the backdrop to avoid a flat gradient.
- Focus rings glow softly in the accent color; hover lifts cards by a hair (translate + brightness), never bouncy.

### Public form vs. dashboard
- **Public form:** same visual family but lighter and friendlier — glass card floating over a soft gradient background, generous spacing, large full-width inputs, sticky primary button within thumb reach, clear step-like rhythm. It must remain legible in bright outdoor light: strong contrast between text and glass; use slightly more opaque surfaces on mobile than on the dashboard. Institution/campaign name at the top, short reassurance line ("Takes under a minute. Your details go straight to the admissions team.").
- **Dashboard:** denser, structured shell with a collapsible sidebar or slim left rail, top bar, stats row, and the glass table card filling the main region. Filters live in a compact toolbar/chip row above the table so the table stays the hero.

### Suggested token direction (derive and refine)
- **Backdrop:** near-black navy `#070B1A` → deep indigo `#0E1530` with radial washes of electric blue, violet, and a hint of teal.
- **Glass:** white at 4–8% fill, `backdrop-blur`, border white at 10–16%, soft shadow + top-edge inner highlight.
- **Text:** primary `#F4F7FF`, secondary `#A9B4D0`, muted `#6F7C9E`.
- **Accent / primary:** electric blue → cyan gradient (e.g. `#4F7CFF` → `#37D5FF`) for primary buttons, live indicators, focus, selection.
- **Score:** Hot `#FF6B5E`/coral glow, Warm `#FFB547`/amber, Cold `#5FA8FF`/cool blue, Unscored neutral slate.
- **Status:** New accent-tinted, Contacted blue, Qualified violet `#A78BFA`, Converted emerald `#3DDC97`, Archived neutral grey.
- **Danger:** soft rose `#FF5C7A` on translucent rose glass.
- **Radii:** cards 20–24px, controls 12px, badges/pills 999px.
- **Elevation:** layered shadows with a faint accent tint, never harsh black drop shadows.

### Motion
- Purposeful and short (150–300ms), ease-out for entrances, ease-in-out for state changes.
- Motion qualifies: new row arrival, stat counter tick, live dot pulse, toast slide-in, modal/drawer transitions, QR reveal, filter chip updates.
- Respect reduced-motion preferences; nothing loops except the live pulse (and even that stays subtle).

### Accessibility & responsiveness
- WCAG AA contrast on all text over glass; never rely on color alone for score/status (label + color).
- Full keyboard operability for the dashboard, visible glowing focus states, semantic form labels, error text tied to fields.
- Public form: mobile-first 360px and up, single column, thumb-friendly controls, 16px+ input text to prevent zoom, safe-area padding, sticky submit.
- Dashboard: desktop-first but usable on tablet and phone (table collapses to stacked lead cards or horizontal scroll with sticky key columns; sidebar becomes a drawer; filter bar wraps).
- Touch targets ≥ 44px on mobile.

### Tone of voice
- Calm, direct, human, confident. Short sentences. No jargon, no exclamation marks in the dashboard, no robotic error codes for visitors.
- Microcopy examples:
  - Form intro: *"Share your details with the admissions team."*
  - Form helper: *"Takes under a minute."*
  - Consent: *"I agree that my details may be stored and used to contact me about admission."*
  - Submit: *"Submit my details"* → busy *"Sending…"* → success *"Thank you — the admissions team has your details."*
  - Offline success: *"Saved on this device. We'll send it as soon as you're back online."*
  - Validation: *"Enter a valid email address, like name@example.com."*
  - Dashboard empty: *"No leads yet. Create a campaign, share its QR code, and watch submissions arrive here live."*
  - Connection: *"Live"* / *"Reconnecting — leads are still being saved."*
  - Export: *"Preparing your spreadsheet…"* → *"Export ready"*.
  - Delete blocked: *"This campaign has 128 leads and can't be deleted. Delete or archive its leads first."*

---

## 9. Screen inventory & sidebar navigation

### Sidebar navigation catalog

Every sidebar entry must lead to a real, functional page. Nothing decorative or placeholder.

| Sidebar item | Route | Functional page |
| --- | --- | --- |
| **Overview** | `/dashboard` | Home: KPI stat cards, live arrival feed, quick actions (New campaign, Open form) |
| **Leads** | `/dashboard/leads` | Full live leads table, search, filters (campaign, date range, score, status), lead detail drawer, Export (full / filtered) |
| **Campaigns** | `/dashboard/campaigns` | Campaign list with lead counts, New campaign, open campaign detail: QR panel (download/print/copy/open form) + form editor with live preview + delete rules |
| **Analytics** | `/dashboard/analytics` | Reporting: KPI row, leads over time (monthly/yearly/daily), campaigns created, campaign performance, score/status breakdowns, lead profile breakdowns, arrival pattern |
| **QR Codes** | `/dashboard/qr` | All campaign QR codes in one grid: download PNG, print sheet, copy link, open form |

- **Campaign detail** (`/dashboard/campaigns/:id`) is a sub-page reached from Campaigns, not a sidebar item.
- **Lead detail** is a drawer over Leads, not a page.
- **Export** is an action inside Leads, not a sidebar item.
- Sidebar layout: brand at top, the five links in the middle, admin email + **Sign out** pinned at the bottom. Collapsible rail on desktop, drawer on mobile.
- No Settings, Team, Integrations, Messaging, or Notification entries in v1 — nothing functional behind them.

### Screens

| # | Screen / surface | Purpose |
| --- | --- | --- |
| 1 | **Public form** (`/form/:campaignId`) | Mobile-first dynamic lead capture, offline-capable |
| 2 | **Form success state** | Confirmation (online sent / offline queued), clear next action |
| 3 | **Campaign not found** | Friendly public error when a QR points to an unknown/removed campaign |
| 4 | **Admin sign-in** | Email + password authentication |
| 5 | **Overview** | KPI stat cards, live arrival feed, quick actions |
| 6 | **Leads** | Full live table, search, filters, lead detail drawer, export |
| 7 | **Campaigns list** | All campaigns with lead counts and quick actions |
| 8 | **New campaign** | Name → create → QR ready confirmation |
| 9 | **Campaign detail** | QR panel (download/print/copy/open) + form editor + live mobile preview + danger zone |
| 10 | **Analytics** | KPI row + time, campaign, score, status, profile, and arrival charts with date/campaign filters |
| 11 | **QR Codes** | All campaign QR codes with download, print, copy link, open form |
| 12 | **Export dialog** | Choose full vs. filtered export, progress and success feedback |
| 13 | **Delete-blocked dialog** | Explains why a campaign with leads cannot be deleted |
| 14 | **Global states** | Toasts, realtime connection status, loading skeletons, empty states, error boundary |

---

## 10. Component inventory (for UI generation)

**Primitives**
- Glass surface / card (with layered variants: base, raised, overlay)
- Button (primary gradient, secondary glass, ghost, danger, icon-only; sizes sm/md/lg; loading + disabled states)
- Input (text, email, date), Select (custom glass dropdown + native mobile select for the public form), Checkbox (including consent), Textarea
- Field wrapper (label, required marker, helper text, inline error)
- Badge / pill (Hot · Warm · Cold · Unscored; New · Contacted · Qualified · Converted · Archived)
- Toggle / switch, Tabs/segmented control, Tooltip, Progress bar/spinner, Skeleton loader
- Modal / dialog, Drawer / side panel, Toast / notification stack, Dropdown menu, Pagination
- Avatar / monogram, live status dot, icon set (consistent thin-line style)

**Product components**
- Stat card (label, value, delta, optional sparkline, live tick animation)
- Live leads table (header, sortable columns, row highlight on arrival, row action menu, pagination footer, connection pill)
- Lead detail drawer (profile header with display name + score + status, grouped field values, timestamps, campaign link)
- Filter toolbar (search input, campaign select, date range, score select, status select, active filter chips, clear all)
- Export button + export scope dialog
- Campaign card (name, created date, lead count, score breakdown mini-bar, actions)
- QR panel (QR on light inset tile, campaign name, link copy, download PNG, print, open form)
- Printable QR sheet layout
- Form builder (ordered field rows: drag handle, label, type, required toggle, options editor, remove; add-field button; live preview pane)
- Mobile form preview frame (device-framed preview inside campaign detail)
- Public form shell (brand/campaign header, glass card, grouped fields, consent block, sticky submit footer, offline/saved banner, success panel)
- Connection status pill, offline banner, empty states (per screen), error state

**Analytics components**
- KPI stat card (value, delta, share %)
- Chart card (title, subtitle, granularity toggle, range context, legend, tooltip, empty/loading state)
- Area/line chart (leads over time, monthly/yearly/daily)
- Ranked horizontal bar list (leads per campaign, top countries, top courses of study)
- Compact bar chart (campaigns created per month/year)
- Donut / stacked bar (score distribution, status pipeline)
- Split bars (Program: Bachelor's vs Master's; Level of education)
- Arrival heatmap or bar chart (day of week × hour)
- Date-range + campaign filter bar for the Analytics page

---

## 11. Key states & edge cases the UI must cover

- **Form loading / missing campaign / campaign with no fields** (graceful fallback).
- **Form validation errors** shown inline after blur/submit; first invalid field focused.
- **Submitting online** → disabled button + spinner → success panel; network failure → treated as offline queue (never a dead end).
- **Offline queue:** "Saved on this device" state; pending count; auto-sync when back online; success updates to "Sent"; a replay that the server already has shows the same success (no duplicate, no error).
- **Duplicate scan:** visitor who already submitted sees a friendly confirmation rather than a blank form or error.
- **Dashboard:** loading skeletons; empty (no campaigns vs. no leads); filtered-empty; live arrival while scrolled (new-rows indicator); reconnecting then catching up; export in progress / success / failure; campaign with thousands of leads (pagination, smooth search).
- **Campaign editing:** unsaved changes guard; schema edit with existing leads (explanatory note: existing data is kept as captured); delete blocked when leads exist; delete confirm when empty.
- **Auth:** wrong password, rate-limited, expired session → redirect to sign-in with a calm message.
- **QR:** print layout fits an A4/Letter sheet with legible instructions; downloaded PNG has adequate quiet zone and contrast.
- **Analytics:** no leads yet (empty state explaining charts appear after the first lead); filter range with zero results (friendly "No leads in this period"); campaign with no data; partial field coverage (hide empty breakdowns); loading skeletons per chart; live refresh without resetting hover/tooltips.

---

## 12. Out of scope for v1 (do not design or imply)

- Multi-tenant / multiple organizations or client workspaces.
- Role-based permissions beyond the single admin account.
- Self-service admin registration or user management.
- WhatsApp or other automated follow-up messaging.
- QR-based photo capture or document upload.
- Analytics the data cannot support: QR scan counts, page views, traffic sources, device/browser geo breakdown, funnel drop-off, revenue/ROI, cohorts. (The Analytics page covers lead, campaign, score, status, form-field, and time-based reporting only.)
- Native mobile apps, browser extensions, or public campaign landing pages beyond the form.
- Payment, scheduling, or CRM integrations.

---

## 13. Success looks like

- A visitor can scan, complete, and submit the form in **under 60 seconds** on a mid-range phone, even with no signal.
- A new lead appears on the admin dashboard **within a moment** of submission, with no manual refresh.
- Zero duplicate leads after offline replays or retries; zero lost submissions.
- An admin can go from **New campaign → QR on the booth** in under 30 seconds.
- Any filtered view can be exported to a clean `.xlsx` that opens without repair prompts in Excel, Sheets, and LibreOffice.
- An admin can open Analytics and see leads by month/year, campaigns created, campaign performance, and score/profile breakdowns in one view.
- The dashboard stays responsive and readable with **10,000+ leads** across many campaigns.
- Both interfaces feel like one premium product: dark, glassy, calm, legible, Montserrat-set, and unmistakably built for admissions.
