# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

# Environment

**The app is already deployed and running on Railway.** Backend and frontend are
both hosted there, wired to GitHub. Do not propose or build a deployment setup —
no Dockerfiles, no `railway.json`, no service creation. If deployment work is
genuinely needed, ask first.

The Railway account that owns the deployment is **not** the one usually linked in
tooling, so the Railway MCP tools cannot see the project, its services, or its
logs. Ask for logs to be pasted rather than trying to fetch them.

Local development and the deployed app both point at the **same shared remote
Postgres on Railway** (confirmed 2026-07-30). One database serves every
developer's machine and the deployed site.

Practical consequences:
- Test data is disposable but it is not private. Anything you create, mutate or
  delete shows up on the deployed site and on every teammate's machine. Prefix
  throwaway fixtures recognisably (e.g. `ZZTEST`) and clean up after yourself.
- Destructive UI actions are fair game while testing — accepting a bid, closing
  an auction, filing a dispute, raising a suspension — but do them on your own
  fixtures, not on rows someone else may be demoing.
- Stripe and EasyPost use **test** keys, so payments and shipment trackers never
  bill. Mailgun and S3 are **live** accounts, so mail really sends and uploads
  really land in the bucket — use throwaway addresses.
- Migrations hit the database the deployed app runs against, so coordinate
  before running one. There are no real customers yet, but a bad migration takes
  the deployed site down along with everyone's local setup.

**Migrations do not replay from empty.** The chain in `backend/drizzle/migrations`
describes how the existing database evolved, not how to build one. `0000` expects
the Better Auth `user`/`session` tables to exist already, and a later migration
renames `registration_step` to `registrationStep`, which collides with what
current Better Auth creates. Verified 2026-07-30 against a clean Postgres. This
only matters if someone needs a brand-new database; the running one is fine.

# Test Accounts

**When you need to log in to test something, reuse one of these accounts. Do not
create a new user unless the test genuinely needs a fresh one.**

| Role | Email | Password |
| --- | --- | --- |
| admin | a@a.com | 12345678 |
| dealer | 1@4.com | 12345678a |
| dealer | peter@prioritysoft.io | 12345678a |
| seller | 1@1.com | 12345678a |

The admin password is 8 characters with no letter suffix. The other three end
with `a`.

Sign in at `/signin` — plain email and password, no 2FA and no email
verification step. After login you land on `/admin/dashboard`,
`/dealer/dashboard` or `/seller/dashboard` depending on role.

These are dummy development accounts. Feel free to change their data, place
bids, accept offers or otherwise mutate state while testing — but remember the
database is shared (see Environment above), so prefix new fixtures with `ZZTEST`
and don't wreck rows someone else may be demoing.

Need a brand-new admin instead? Use `/dev-create-admin` (see Commands below).

# Branching

**Always work on `development`, and only on `development`.** Commit ticket work
straight onto it — no `feat/*` branch, no merge step. A branch per ticket only
strands finished work off to the side until someone notices and merges it.

`master` is what Railway deploys, so committing there ships straight to the
running site. It advances only by a deliberate release merge from `development`.

- If you find yourself on any branch other than `development`, stop and switch
  before making any change.
- Other sessions commit to `development` at the same time, so `git add` your
  files by name — never `git add -A`, `git commit -a` or `git stash`. See the
  concurrent-sessions notes for why.

# Layout

Two independent packages, no root `package.json` — install and run each separately:
- `backend/` — NestJS 11 API (TypeScript, Drizzle ORM, default port **4000**)
- `frontend/` — Next.js 16 + React 19 + Tailwind 4 (App Router, `src/app`, default port **3000**)

A POC reference project lives outside this repo, as a sibling folder at `../luvore.poc/` (see Design Reference below).

# Commands

Backend (`cd backend`):
- `npm run start:dev` — watch-mode dev server
- `npm run build` — `nest build` → `dist/`
- `npm run lint` — eslint --fix
- `npm test` — jest (all `*.spec.ts` under `src/`)
- `npx jest src/utils/haversine.spec.ts` — run a single test file
- `npx jest -t "name"` — run tests matching a name
- `npm run test:e2e` — e2e suite (separate config `test/jest-e2e.json`)

Frontend (`cd frontend`):
- `npm run dev` — Next dev server
- `npm run build` / `npm start`
- `npm run lint` — eslint
- No frontend test runner — all tests live in `backend/`.

**Bootstrap a local admin:** visit `/dev-create-admin` (server action gated to `NODE_ENV=development`) — signs up via Better Auth then promotes the row to `role = 'admin'`.

# Architecture

**Single shared Postgres, two processes.** Both backend and frontend connect to the *same* database via `pg`. `backend/src/database/schema.ts` is the single source of truth for the schema (Drizzle, mostly camelCase column aliases to match Better Auth conventions).

**Auth lives in the frontend, validation happens in both.** Better Auth is configured only in `frontend/src/lib/auth.ts` (email/password + `admin()` plugin) and writes `session`/`user` rows to the shared DB. The backend has no Better Auth dependency: `backend/src/auth/auth.guard.ts` validates the session by stripping the HMAC suffix off the token (`token.split('.')[0]`) and looking it up directly in `sessionTable`. The guard also enforces `suspendedAt` (throws `ACCOUNT_SUSPENDED`). Protected routes use `@UseGuards(AuthGuard)` and read `req.user.id`.

**Frontend → backend traffic is proxied.** Browser code calls the axios instance in `frontend/src/lib/api.ts` (`baseURL: /api/backend`), which attaches the session token as a `Bearer` header. The Next route `frontend/src/app/api/backend/[...slug]/route.ts` forwards to `NEXT_PUBLIC_API_URL` (it strips `content-encoding`/`content-length` to avoid double-decoding). A 401 — or 403 `ACCOUNT_SUSPENDED` — triggers sign-out + redirect to `/signin` in the response interceptor.

**Backend module map** (`backend/src/`, each is a Nest feature module wired in `app.module.ts`): `auctions` (auctions + bids + transactions + revised-price + the per-minute `auction-sweep`), `users`, `admin`, `messages` (socket.io), `stripe` (payments, dealer subscriptions, daily fee cron), `promotions`, `notifications`, `dealer-documents`, `platform-settings`, `postcodes` (UK ONSPD import), `watch-recognition`, `mail`, `s3`.

**Cron sweeps run on every backend instance — design for it.** Two dev backends share one DB (see memory), so scheduled work must be safe to run concurrently. The established pattern (`auctions/auction-sweep.service.ts`): mutate state with a single SQL `UPDATE`, then emit notifications keyed off a `dedupe_key` via a `NOT EXISTS` anti-join so each event fires exactly once across instances. `@Cron` jobs also live in `stripe/fee.service.ts`, `promotions/`, `admin/suspension-sweep.service.ts`, `postcodes/`.

**Realtime messaging** — `messages/messages.gateway.ts` is a socket.io `@WebSocketGateway` on path `/messages/socket.io`, authenticating the handshake with the same session-token scheme as the HTTP guard. Frontend client is `frontend/src/context/SocketContext.tsx`.

**Watch recognition is the one model call** — `watch-recognition/watch-recognition.service.ts` compresses uploads with `sharp`, then calls OpenRouter (`anthropic/claude-sonnet-4.6`, `OPENROUTER_API_KEY`) with a strict JSON-only prompt. Everything else is deterministic code.

**External services:** Stripe (payments + dealer subscriptions), AWS S3 (image storage, presigned URLs; Next `images.remotePatterns` allows `*.amazonaws.com`), SMTP via nodemailer (password reset from frontend, transactional mail from backend `mail` module). All configured through env vars (`.env`, loaded by `@nestjs/config` / `dotenv`).

# Database Migrations

Never write migration SQL files manually. Always use Drizzle CLI:

1. Edit `backend/src/database/schema.ts` with the schema changes
2. Run `cd backend && npx drizzle-kit generate` to generate the migration (output: `backend/drizzle/migrations`)
3. Run `cd backend && npx tsx src/migrate.ts` to apply it

Note: the `npm run migrate` script runs the *compiled* migrator (`node dist/src/migrate`, needs `npm run build` first). For source-level runs use the `npx tsx` form above.

# Design Reference

When building UI components, consult both sources and combine them:
1. **POC project** at `../luvore.poc/src/pages/` (sibling folder to this repo) — reference implementation with visual design decisions already made. Read the relevant page (e.g. `seller/Dashboard.jsx`) before building the equivalent in this project.
2. **Design skill** (`designPrinciples`) — Refactoring UI principles + color palettes + font recommendations. Use the `designPrinciples` skill for layout, hierarchy, spacing, and color decisions.

Always read the POC page first to understand the intended design, then apply Refactoring UI principles to refine it.

## eBay as a UI reference

Most of the current batch of tickets are UI requests modelled on eBay. When a
ticket is vague about how something should look or behave, look at how eBay does
it and follow that, rather than inventing a pattern.

Two pages worth referencing:
- **All products / search results** — listing grid and list views, filters and
  facets in the sidebar, sort controls, pagination.
- **Individual product listing** — image gallery, title/price block, bid and
  buy-now controls, seller info, item specifics, description tabs. Example:
  https://www.ebay.co.uk/itm/236933248549

Treat eBay as a behavioural reference only — copy the interaction patterns and
information hierarchy, not the branding or visual styling. Luvore's own look
still comes from the POC pages plus the `designPrinciples` skill. If eBay's
pattern conflicts with the POC, say so and pick one instead of blending them
(Rule 7).

# Code Style

Follow Prettier conventions in all backend TypeScript code:
- Single quotes
- Trailing commas everywhere (functions, arrays, objects, imports)
- 80 char print width
- 2 space indent
- Semicolons


These rules apply to every task in this project unless explicitly overridden.
Bias: caution over speed on non-trivial work.

## Rule 1 — Think Before Coding
State assumptions explicitly. Ask rather than guess.
Push back when a simpler approach exists. Stop when confused.

## Rule 2 — Simplicity First
Minimum code that solves the problem. Nothing speculative.
No abstractions for single-use code.

## Rule 3 — Surgical Changes
Touch only what you must. Don't improve adjacent code.
Match existing style. Don't refactor what isn't broken.

## Rule 4 — Goal-Driven Execution
Define success criteria. Loop until verified.
Strong success criteria let Claude loop independently.

## Rule 5 — Use the model only for judgment calls
Use for: classification, drafting, summarization, extraction.
Do NOT use for: routing, retries, deterministic transforms.
If code can answer, code answers.

## Rule 6 — Token budgets are not advisory
Per-task: 4,000 tokens. Per-session: 30,000 tokens.
If approaching budget, summarize and start fresh.
Surface the breach. Do not silently overrun.

## Rule 7 — Surface conflicts, don't average them
If two patterns contradict, pick one (more recent / more tested).
Explain why. Flag the other for cleanup.

## Rule 8 — Read before you write
Before adding code, read exports, immediate callers, shared utilities.
If unsure why existing code is structured a certain way, ask.

## Rule 9 — Tests verify intent, not just behavior
Tests must encode WHY behavior matters, not just WHAT it does.
A test that can't fail when business logic changes is wrong.

## Rule 10 — Checkpoint after every significant step
Summarize what was done, what's verified, what's left.
Don't continue from a state you can't describe back.

## Rule 11 — Match the codebase's conventions, even if you disagree
Conformance > taste inside the codebase.
If you think a convention is harmful, surface it. Don't fork silently.

## Rule 12 — Fail loud
"Completed" is wrong if anything was skipped silently.
"Tests pass" is wrong if any were skipped.
Default to surfacing uncertainty, not hiding it.
