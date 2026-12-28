# Cloudflare Deployment — Lead Capture Engine

_Status: analysis only. No code, config, or infrastructure has been changed._

---

## 1. What the system is today

| Piece | Current implementation | Cloudflare impact |
| --- | --- | --- |
| Web app | Next.js 16 (`apps/web`), Node server, Tailwind, Recharts, `socket.io-client` | Runs on Workers via the OpenNext adapter (`@opennextjs/cloudflare`) |
| API | Express 5 (`apps/api`), long-running Node HTTP server | **Does not run as-is** on Workers; needs Hono/Workers rewrite *or* stay on a Node container |
| Database | PostgreSQL 16, `pg` Pool, `node-pg-migrate`, heavy use of transactions, `jsonb`, `bytea` | Workers cannot open raw TCP to local Postgres; need Hyperdrive + hosted Postgres, or rewrite for D1 |
| Realtime | Socket.IO server attached to the same HTTP server, JWT handshake in `io.use`, broadcasts `lead:created` to all admins | **Workers cannot host Socket.IO** in a normal fetch handler; needs Durable Objects or a protocol change |
| QR codes | Generated server-side (`qrcode`), PNG + SVG stored as `bytea`/`text` in Postgres, served by API | Works as-is; **R2 not required** |
| Exports | ExcelJS builds `.xlsx` in memory and streams it (no disk) | Works, but CPU/memory/time limits on Workers matter |
| Auth | JWT (12h) + bcryptjs + helmet + CORS | Works on Workers (`nodejs_compat`); bcryptjs is pure JS |
| Rate limiting | `express-rate-limit` **in-memory** store | Per-isolate and unreliable at the edge; move to WAF rules or Durable Object |
| Files/static | Next `public/` images bundled at build; no user uploads; no local file writes anywhere | No R2 bucket needed for v1 |
| Logging | pino / pino-http to stdout | Works via `wrangler tail` / Logpush |

**Bottom line:** the web app ports cleanly; the API and realtime layer are the two real blockers. Nothing in the product currently needs object storage.

---

## 2. Direct answers to your questions

### Can it be hosted on Cloudflare?
Yes, but not by lifting the current Express + Socket.IO server onto Workers unchanged. There are two realistic paths:

- **Path A — Hybrid (lowest risk, recommended first):** Cloudflare fronts everything (DNS, TLS, WAF, rate limiting, caching). Next.js runs on Workers via OpenNext. Express API stays on a Node host (Cloudflare Containers, Fly.io, Railway, Render, or a small VPS) and connects to a managed Postgres (Neon, Supabase, or Cloudflare-adjacent). Socket.IO stays exactly as it is.
- **Path B — Full Cloudflare Workers:** rewrite the API from Express to Hono on Workers, replace Socket.IO with Durable Objects (or SSE/polling), connect Postgres through Hyperdrive to a hosted Postgres. Same database schema and SQL, so migrations survive.

### Do we need R2?
**No, not for the current feature set.** QR images live in Postgres (`qr_codes.png`/`svg`), Excel exports are generated in memory, and there are no user uploads. R2 becomes useful only if you later add: stored export files or scheduled report archives, campaign banner/media uploads for the public form, database/file backups, or OpenNext incremental-cache/asset storage (OpenNext can use R2 for Next.js cache — the one likely near-term reason).

### Do we need Workers?
For the **web app**, yes if you want Next.js on Cloudflare (Workers + OpenNext). For the **API**, only in Path B. In Path A the API stays a normal Node process and Workers is optional. Cloudflare *Pages* is being folded into Workers; use Workers + OpenNext rather than Pages for a new Next.js 16 deploy.

### Do we need a Cloudflare database migration?
Not necessarily.

- **Keep Postgres (Path A or B with Hyperdrive):** no schema migration. You host Postgres externally (Neon/Supabase/RDS) and point `DATABASE_URL` at it. Run the existing `node-pg-migrate` migrations from your machine or CI. Workers reach it through **Hyperdrive** (Cloudflare's connection pooler/proxy) because Workers have no persistent TCP pool and short-lived isolates would otherwise exhaust Postgres connections.
- **Move to D1 (SQLite):** this is a real migration. Your SQL uses `gen_random_uuid()`, `jsonb` with `jsonb_typeof` checks, `bytea`, `SELECT ... FOR UPDATE`, regex constraints, and interactive transactions (`PoolClient`). D1 has no interactive transactions (batch only), different types/functions, and `node-pg-migrate` won't run on it. Rewriting the schema, migrations, and every transactional query would be a multi-day project with real regression risk. **Not recommended for v1.**

### Can we keep our local Postgres?
Not directly. Workers cannot connect to `localhost` / a Docker Postgres on your laptop, and exposing your local Postgres to the internet is a bad idea. For production, move the data to a hosted Postgres (Neon free tier is the easiest; Supabase works too). Your local Docker Postgres remains your dev/test database — the schema and `DATABASE_URL` abstraction don't change.

---

## 3. Path A vs Path B

| | Path A — Hybrid | Path B — Full Workers |
| --- | --- | --- |
| Web on CF Workers | Yes (OpenNext) | Yes |
| API | Express on Node container (Cloudflare Containers / Fly / Railway) | Hono rewrite on Workers |
| Postgres | Hosted PG, direct from container | Hosted PG via Hyperdrive |
| Realtime | Socket.IO unchanged | Durable Object WebSockets or replace with SSE/polling |
| Code changes | Almost none (env, CORS, deploy config) | Express→Hono rewrite, Socket.IO replacement, rate-limit/WAF, Node API audit |
| Operational simplicity | Two deploy targets | One platform, but more moving parts to debug |
| Cost | CF cheap + ~$5–10/mo container + PG | Workers paid ($5/mo) + Hyperdrive + PG; Durable Objects billed on duration/requests |
| Lock-in | Low | Medium (Durable Objects, Workers runtime) |
| Risk | Low | Medium–High until realtime is proven under load |

Suggested sequence: ship Path A first to get custom domain, TLS, WAF, edge rate limiting, and real user feedback; only move the API to Workers if the container cost/ops overhead justifies it.

---

## 4. Cloudflare-specific downsides and limits to plan around

1. **No Socket.IO on Workers.** Socket.IO needs a stateful HTTP server with long-lived connections and fallback polling. Workers are stateless request handlers. Options: Durable Object per room (hibernatable WebSockets), or switch the client to SSE (`EventSource`) / short polling of a `leads?since=` endpoint. A Durable Object rewrite is very doable (one DO class, broadcast `lead:created`), but it's new code and a new failure mode — test reconnects and multiple API instances/isolates.
2. **`pg` over Workers.** Raw `pg` requires `nodejs_compat` + Hyperdrive. Without Hyperdrive, every isolate opens its own connections and will exhaust Postgres. Hyperdrive also caches connections at the edge, so latency drops, but you must still keep `PG_POOL_MAX` sane.
3. **CPU and wall-clock limits.** Workers Free is 10 ms CPU/request; Paid is 30 s CPU by default (configurable). QR generation at 1024px and ExcelJS exports are the heaviest endpoints. They should fit Paid limits, but benchmark the export of a large leads table; if it exceeds limits, move exports to a Queue/Workflow or to the container API.
4. **Request/response size limits.** ~100 MB request body cap on Workers; export memory is bounded by isolate memory (128 MB). Fine at current scale (single client, event-sized data), but guard exports with filters/row caps.
5. **In-memory rate limiting is wrong at the edge.** `express-rate-limit` memory store counts per isolate, so limits are effectively multiplied by request distribution. Use Cloudflare WAF Rate Limiting rules on `POST /public/...` endpoints (good fit for your 2,000-per-15-min-per-IP setting), or back the limiter with a Durable Object/KV if you need exact app-level counts. Also read client IP from `CF-Connecting-IP`, not `X-Forwarded-For`.
6. **Preview/local/dev divergence.** `wrangler dev` emulates Workers, not Node; subtle differences in `Buffer`, `crypto`, fonts, and Node built-ins are common. pino works, dotenv is unnecessary (use `wrangler secret` / `vars`), and `node:crypto` is supported via compat.
7. **Secrets/config.** `.env` at repo root is read by the current config loader. On Workers that file does not exist — move to Wrangler vars/secrets and make the loader tolerate missing `.env`. `DATABASE_URL`, `JWT_SECRET`, `PUBLIC_URL`, `WEB_ORIGIN`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_PUBLIC_URL` all need production values; `PUBLIC_URL` **must** be the final `https://` domain because QR codes permanently encode it (changing domains later means regenerating/backfilling QR codes — you already have `qr:backfill`).
8. **CORS + cookies/JWT.** Public form is on the same domain, but API on a different hostname means `WEB_ORIGIN` must match exactly and Socket.IO CORS must allow it. Simplest: put web and API under the same custom domain (`app.example.com` + `api.example.com`) and configure CORS deliberately.
9. **Cold starts / isolate churn.** Worker isolates spin down; no in-process cron or timer. Any scheduled cleanup/backfill must move to Cloudflare Cron Triggers.
10. **Vendor coupling.** Path B couples realtime to Durable Objects and deploy to Wrangler. Path A keeps the app portable.

---

## 5. Setup outline — Path A (recommended first deployment)

1. **Provision Postgres.** Create Neon (or Supabase) project in the same region as the Workers (e.g., `us-east-1` / `eu-west-1`). Copy the pooled connection string into `DATABASE_URL`.
2. **Run migrations.** From your machine, point `DATABASE_URL` at the hosted DB and run `npm run db:migrate`, then `npm run admin:create` for the production admin. (You can wrap this in a CI step later.)
3. **Deploy the web app to Cloudflare Workers.**
   - Add `@opennextjs/cloudflare` and `wrangler` as dev dependencies in `apps/web`.
   - Add `wrangler.jsonc` (compatibility flags `nodejs_compat`, `nodejs_compat_populate_process_env`; assets binding; `compatibility_date`).
   - Build with `opennextjs-cloudflare build` then `opennextjs-cloudflare deploy`.
   - Set `NEXT_PUBLIC_API_URL=https://api.<domain>` and `NEXT_PUBLIC_PUBLIC_URL=https://<domain>` at build time (Next inlines `NEXT_PUBLIC_*`).
   - Optional: R2 bucket binding for Next cache if you use ISR/image optimization.
4. **Deploy the API as a Node service** (Cloudflare Containers, Fly.io, Railway, or Render).
   - Build: `npm run build:packages && npm run build -w @lead-capture/api`; start: `node apps/api/dist/server.js`.
   - Env: `NODE_ENV=production`, `DATABASE_URL` (hosted PG), `JWT_SECRET` (32+ random chars), `PUBLIC_URL`, `WEB_ORIGIN`, `API_HOST=0.0.0.0`, `API_PORT` (platform-provided).
   - WebSockets must be enabled on the platform (Socket.IO needs them).
   - Point `api.<domain>` at the service through Cloudflare proxy (orange cloud), enabling WebSockets.
5. **Cloudflare edge controls.** WAF rate-limit rules for public lead submission and login; Bot Fight Mode/captcha only if needed (avoid blocking QR scans on event Wi-Fi); SSL Full (strict); caching only static Next assets, never API responses.
6. **Verify.**
   - Public form loads and submits from a phone on `https://<domain>/f/q/<token>`.
   - Admin login and dashboard work; live `lead:created` arrives over WebSocket.
   - QR download returns PNG/SVG; Excel export downloads.
   - Health check `GET /health` reachable through `api.<domain>`.
   - Rate limiting triggers correctly behind Cloudflare (IP from `CF-Connecting-IP`).
7. **Cutover care.** Generate QRs only after the final domain is live. If a domain changes later, run the existing `qr:backfill` script and reprint codes.

---

## 6. Setup outline — Path B (full Workers, later if justified)

1. Everything in Path A steps 1–2, plus create a **Hyperdrive** config pointing at the hosted Postgres; bind it to the API Worker (`env.HYPERDRIVE.connectionString`).
2. Replace Express with **Hono** (route handlers are thin; zod validation and SQL helpers can be reused). Keep business logic in `packages/shared`/modules where possible. Set `nodejs_compat`, remove dotenv, use `c.env` bindings/secrets.
3. Replace `pg.Pool` with per-request connections via Hyperdrive (or a small helper that creates/reuses clients per request). Keep transactions; they work over Hyperdrive.
4. Replace Socket.IO with **Durable Objects**: one `RealtimeRoom` DO using hibernatable WebSockets; API Worker calls it via stub on `lead:created`. Update `apps/web/src/lib/realtime.ts` to use raw WebSocket or keep socket.io-client pointed at a DO-backed endpoint (easier: switch to native WebSocket or SSE).
5. Move rate limiting to WAF rules (+ optionally a DO counter). Move any scheduled work to Cron Triggers.
6. Set secrets with `wrangler secret put` (`DATABASE_URL`, `JWT_SECRET`), vars for `PUBLIC_URL`, `WEB_ORIGIN`.
7. Benchmark QR creation and Excel export against Workers limits; if export fails, route it to a Queue/Workflow or keep a tiny Node service for exports only.
8. Deploy with `wrangler deploy`; smoke-test realtime across multiple tabs and reconnect scenarios.

---

## 7. Recommendation

- Start with **Path A**: Cloudflare DNS/TLS/WAF + Next.js on Workers (OpenNext) + Express API on a small Node host + hosted Postgres (Neon). No R2, no D1, no schema migration, Socket.IO unchanged.
- Keep the current Postgres schema. Do **not** move to D1 for v1.
- Revisit **Path B** (Hono + Hyperdrive + Durable Objects) only if you want single-platform ops or need to scale API instances; it's a contained rewrite of `apps/api` and `apps/web/src/lib/realtime.ts`, not of the data model.

## 8. Decisions needed from you

1. Path A now, or commit to Path B?
2. Which Postgres host (Neon vs Supabase vs existing)?
3. Domain name (must be final before QR codes are issued).
4. API host preference if Path A (Cloudflare Containers vs Fly vs Railway).
5. Is realtime critical at launch, or could polling/SSE replace Socket.IO if you go full Workers?
