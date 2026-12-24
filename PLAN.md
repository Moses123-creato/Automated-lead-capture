# PLAN

Source of truth: `MASTER_PROMPT.md` + `agent.md`. This file tracks scaffold status and build order.

## Current status

- [x] Verify and shallow-clone all 7 reference repos into `opensrc/` (git-ignored)
- [x] npm workspaces scaffold (web / api / db / shared), root configs, env template
- [x] `pg.Pool` module with explicit pool sizing, timeouts, idle error handling
- [x] PostgreSQL 16 Docker Compose + initial SQL migration applied
- [x] Admin auth: bcrypt hash, JWT login, `/me`, admin Socket.IO handshake, rate limit
- [x] API smoke tests, lint, typecheck, production build, dev startup smoke
- [x] Local `.env` generated (git-ignored) with admin seeded

## Next (master prompt build order)

1. **Day 2:** campaign creation from default field schema; public form at `/form/:campaignId`; submission API with server-side validation, rate limiting, idempotent `INSERT ... ON CONFLICT (client_uuid) DO NOTHING`
   - [x] Backend slice: migrations (`campaigns.updated_at`, `leads.score` nullable), shared Zod contracts + default schema, campaigns/leads/public endpoints, `lead:created` socket event to authenticated admins, API integration + 1,000-submission load tests
   - [ ] UI slice: public form at `/form/:campaignId` (separate pass — backend only was requested)
2. **Day 3:** QR generation (`qrcode`) pointing to the public form; Socket.IO broadcast only after a successful insert
3. **Day 4:** admin dashboard: JWT login UI, live table patched from socket events, stats cards, search/filter (date range, campaign, score, status)
4. **Day 5:** offline queue: IndexedDB outbox + Workbox Background Sync + retry on reconnect
5. **Day 6:** ExcelJS export (full and filtered, streamed from Postgres), lead scoring, structured logging, rate-limit hardening
6. **Day 7:** daily `pg_dump` to S3-compatible bucket, crash safety/process manager, 500–1,000 concurrent load test with duplicates, env/error audit, printable QR, handoff

UI visual design is a separate pass after the backend and functional dashboard loop are solid.
Do not start Day 5/6 before the Day 2–4 core loop works.

## Working rules

- No ORM; no Prisma. Raw parameterized SQL only.
- Never copy code from `opensrc/`; consult only the mapped repo for the feature being built and state what informed it.
- Broadcast lead events only after the database insert succeeds.
- Every submission path must be idempotent on `client_uuid`.
