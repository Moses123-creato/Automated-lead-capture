# Lead Capture Engine (v1)

Single-client, QR-driven lead capture for admissions events: a mobile-first public form (with an offline outbox), a JWT-gated admin dashboard with live updates over Socket.IO, and server-side ExcelJS exports. PostgreSQL is accessed with raw parameterized SQL via `pg` (no ORM).

## Stack

- **Web:** Next.js 16.5.3 (App Router, Turbopack, Tailwind CSS 4), React 19.3.1, Socket.IO client
- **API:** Node.js, Express 5.3.0, Socket.IO 4.8.4, Zod 4, Pino, JWT, bcryptjs
- **Database:** PostgreSQL 16 (Docker Compose), `pg` + `node-pg-migrate` SQL migrations
- **Tooling:** npm workspaces, TypeScript 5.9.3, ESLint 10

## Requirements

- Node.js >= 22.13 (`.nvmrc` pins 24; verified on 24.16)
- npm 11+
- Docker with Compose
- Ports: web `3001`, API `4000`, PostgreSQL `5432` (localhost only)

## Quick start

```bash
npm install
cp .env.example .env          # fill in real values (a local .env already exists in this checkout)
npm run db:up                 # start PostgreSQL 16 and wait for healthy
npm run db:migrate            # apply SQL migrations
npm run admin:create          # upsert the admin from ADMIN_EMAIL / ADMIN_PASSWORD in .env
npm run dev                   # API on :4000 and web on :3001
```

Local dev credentials live in the git-ignored `.env` (`ADMIN_EMAIL`, `ADMIN_PASSWORD`). Nothing secret is committed.

Smoke checks:

```bash
curl http://localhost:4000/api/health
curl -X POST http://localhost:4000/api/auth/login \
  -H 'content-type: application/json' \
  -d '{"email":"<ADMIN_EMAIL>","password":"<ADMIN_PASSWORD>"}'
```

## Workspaces

| Path | Package | Purpose |
| --- | --- | --- |
| `apps/web` | `@lead-capture/web` | Next.js 16 app (public form + admin dashboard; placeholder home for now) |
| `apps/api` | `@lead-capture/api` | Express 5 + Socket.IO API, auth, scripts |
| `db` | `@lead-capture/db` | Shared tuned `pg.Pool` and SQL migrations |
| `packages/shared` | `@lead-capture/shared` | Zod schemas and shared types |

## Scripts (root)

- `npm run dev` / `dev:api` / `dev:web` / `dev:packages`
- `npm run build`, `npm run typecheck`, `npm run lint`
- `npm run db:up`, `db:down`, `db:logs`, `db:migrate`, `db:rollback`
- `npm run admin:create`
- `npm run start`

## API surface (scaffold)

- `GET /api/health` — liveness + `SELECT 1` database check
- `POST /api/auth/login` — rate-limited (20 / 15 min), returns `{ token, expiresIn, admin }`
- `GET /api/auth/me` — requires `Authorization: Bearer <token>`
- Socket.IO (same port): admin JWT via `auth: { token }`; rejects missing/invalid tokens with `UNAUTHORIZED`

## Database (initial migration)

- `campaigns` (`id`, nullable `client_id`, `name`, `field_schema` JSONB array, `created_at`)
- `admin_users` (`id`, nullable `client_id`, lower-case unique `email`, `password_hash`, `created_at`)
- `leads` (`id`, nullable `client_id`, `campaign_id` FK, unique `client_uuid`, `data` JSONB object, `score` hot/warm/cold, `status`, `created_at`)
- Indexes on `leads(campaign_id)`, `leads(created_at DESC)`, `leads(status)`, plus `client_id` indexes

## Notes

- **TypeScript version:** TS 7.1.2 compiled all four projects successfully in a scratch check, but `eslint-config-next@16.5.3` and `typescript-eslint@8.77.0` declare peer `typescript >=4.8.4 <6.1.0`, and a clean npm install with TS 7.1.2 fails with `ERESOLVE`. The scaffold therefore pins TypeScript `5.9.3`.
- **Reference repos:** Seven reference repositories were verified live and shallow-cloned into `opensrc/` (git-ignored, read-only). They are for logic patterns only; no code has been copied.
- **Roadmap:** see `PLAN.md`.
