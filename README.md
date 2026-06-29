# Luvore Platform

Luxury-watch auction marketplace. Two independent packages sharing one Postgres
database:

- **`backend/`** — NestJS 11 API (Drizzle ORM, default port **4000**)
- **`frontend/`** — Next.js 16 + React 19 + Tailwind 4 (App Router, port **3000**)

Install and run each separately — there is no root `package.json`.

## Getting started

```bash
# backend
cd backend && npm install && npm run start:dev   # http://localhost:4000

# frontend (in another terminal)
cd frontend && npm install && npm run dev         # http://localhost:3000
```

Both processes read the **same** database via `pg`. Schema lives in
`backend/src/database/schema.ts` (single source of truth). Config is via `.env`
in each package.

**Bootstrap a local admin:** visit `/dev-create-admin` (dev only).

## Shipment tracking (EasyPost)

Seller-arranged shipping is tracked live via EasyPost. When the seller submits a
carrier + tracking number, the backend registers a tracker; EasyPost then pushes
status updates to a webhook, which drives a live timeline for both parties and
auto-starts the 48-hour verification timer on delivery. Registration is
non-blocking and the manual "confirm delivery" action remains a fallback.

The provider sits behind a provider-agnostic boundary (`backend/src/tracking/`),
so it can be swapped by rebinding `TRACKING_PROVIDER` in `tracking.module.ts`.

### Configuration

In `backend/.env`:

```env
EASYPOST_API_KEY=          # EasyPost API key (TEST key in dev — test trackers don't bill)
EASYPOST_WEBHOOK_SECRET=   # secret you set when creating the webhook in EasyPost
```

Register the webhook in **EasyPost Dashboard → Webhooks** pointing at your
backend (not proxied through Next):

```
https://<public-host>/tracking/webhook
```

In production this is your API domain; in local dev, expose `localhost:4000` with
a tunnel (see below). The webhook URL hits the backend directly on port 4000.

### Testing locally

Two ways — pick based on what you're testing.

#### 1. Simulator (recommended for UI work) — no EasyPost or tunnel needed

Walk a transaction through every status by hand and watch each render. Requires
`EASYPOST_WEBHOOK_SECRET` set to any value (the simulator signs with it, the
backend verifies with it — they just have to match).

```bash
cd backend
# transaction id is the one in /seller/transactions/<id>
npm run simulate:tracking -- <transactionId> in_transit
npm run simulate:tracking -- <transactionId> out_for_delivery
npm run simulate:tracking -- <transactionId> delivered    # flips to verification, starts 48h timer
npm run simulate:tracking -- <transactionId> exception     # return-to-sender banner
```

Refresh the transaction page after each command. The simulator assigns a fake
tracker id to the transaction if needed and clears any registration error, so it
works even if EasyPost registration never ran. Statuses: `pre_transit`,
`in_transit`, `out_for_delivery`, `delivered`, `exception`.

Note: `pre_transit` has no distinct timeline step (the "Shipped" step already
covers it), so it shows no visible change — start from `in_transit`.

#### 2. Real EasyPost push (validates the live integration)

Expose the backend and let EasyPost push real events:

```bash
cd backend && npm run dev:tunnel        # starts backend + a localtunnel to :4000
```

Open the printed `https://<subdomain>.loca.lt` once in a browser to clear the
localtunnel interstitial, then register `…/tracking/webhook` in EasyPost.

With a **test** API key, EasyPost only accepts its magic tracking numbers, and
each forces a single status. On the shipping step pick carrier **`Other`** (so
the carrier code is omitted) and use:

| Tracking number | Forces status |
| --- | --- |
| `EZ1000000001` | pre_transit |
| `EZ2000000002` | in_transit |
| `EZ3000000003` | out_for_delivery |
| `EZ4000000004` | delivered |
| `EZ5000000005` | return_to_sender → exception |

Submitting a non-test number with a test key fails with
`TRACKER.INVALID_TEST_CODE` (422) — that's expected and non-blocking; the
transaction still advances and the seller sees a "couldn't auto-track" notice.

## Commands

| | backend (`cd backend`) | frontend (`cd frontend`) |
| --- | --- | --- |
| dev | `npm run start:dev` | `npm run dev` |
| build | `npm run build` | `npm run build` |
| lint | `npm run lint` | `npm run lint` |
| test | `npm test` | — (tests live in backend) |

### Database migrations

Never hand-write SQL. Edit `backend/src/database/schema.ts`, then:

```bash
cd backend
npx drizzle-kit generate     # generate migration
npx tsx src/migrate.ts       # apply it
```
