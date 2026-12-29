# Sellora AI

One product photo in, a working online shop out: AI storefronts, Facebook posts, orders and courier booking for sellers in Bangladesh. The full plan is in [docs/MASTERPLAN.md](docs/MASTERPLAN.md).

**Current status:** the build follows the phases in the masterplan. What each phase built and what is left: [Phase 1, commerce core](docs/PHASE-1.md), [Phase 2, AI pages and copy](docs/PHASE-2.md), [Phase 3, Facebook and WhatsApp](docs/PHASE-3.md), [Phase 4, billing and launch](docs/PHASE-4.md), [Phase 5, the Pro marketing suite](docs/PHASE-5.md).

## What's here

| Path | What it is |
| --- | --- |
| `apps/api` | NestJS API at `/v1` and the background worker: login, shops, products, orders, couriers, AI, Facebook, WhatsApp, billing, reports |
| `apps/console` | Next.js seller console: sign-up, products, orders, page editor, posts, inbox, campaigns, reports, settings, in Bangla and English (port 3000) |
| `apps/admin` | Next.js admin for the Sellora AI team: shops, payments, reports, AI cost, switches (port 3002, sign in after `pnpm admin:create you@example.com`) |
| `apps/storefront` | The public website at the root domain, and Next.js storefronts with the cart and order form, served at `<shop>.<root domain>` (port 3001) |
| `packages/db` | Prisma schema and migrations (PostgreSQL) |
| `packages/shared` | Rules shared by API and console: phone numbers, money, districts, delivery charges, order steps, page format, themes, templates, input schemas |
| `packages/ui` | Design tokens (Tailwind v4 theme) and the parts console and admin share |
| `deploy` | Everything for one production server: Docker Compose, Caddy, backup and restore |

## Run it locally

Needs Node 22+, pnpm 11 and Docker.

```bash
cp .env.example .env
pnpm install
pnpm db:up              # Postgres and Redis in Docker
pnpm db:deploy          # apply migrations
pnpm dev                # starts Postgres and Redis if they are off, then API :4000, console :3000, storefront :3001, admin :3002
```

To run the finished build instead, which opens pages much faster but doesn't pick up code changes, stop `pnpm dev` and run:

```bash
pnpm build
pnpm start              # the same addresses as pnpm dev
```

This is for your own computer. For a real server see [docs/DEPLOY.md](docs/DEPLOY.md).

To show the product to someone, run `pnpm demo` in a second terminal. It builds a full demo shop next to your own. See [docs/DEMO.md](docs/DEMO.md).

Why three web apps and not one:

- **Console** (:3000) is where sellers sign in.
- **Storefront** (:3001) is the public website and every shop. Shops also run on the sellers' own domains, so this app must never share an address with a signed-in seller.
- **Admin** (:3002) is for the Sellora AI team only, on an address that can be closed to everyone else.

Background jobs run inside the API.

The root scripts load `.env` for you. A new variable the apps need in development must also be listed under `dev.passThroughEnv` in `turbo.json`, or Turborepo drops it.

Then open http://localhost:3000. Login codes are printed in the API log (`SMS_PROVIDER=console`), so no SMS gateway is needed. Codes that confirm an order appear there too. After you create a shop, it's live at `http://<subdomain>.localhost:3001` (browsers send `*.localhost` to your own machine).

## Tests

```bash
pnpm test:setup         # creates the sellora_test database and migrates it
pnpm test
pnpm typecheck
pnpm --filter @sellora/console i18n     # every console text has a Bangla one
```

The API tests delete rows, so they refuse to run unless the database name ends in `_test`.

## How sign-up works

1. `POST /v1/auth/otp/request` sends a 6-digit code to a `phone` by SMS or an `email` by Zoho Mail (max 3 per phone or email per 10 minutes, 5 minutes valid). Only a keyed hash of the code is stored.
2. `POST /v1/auth/otp/verify` checks it (max 5 tries), creates the user on first login, and sets an httpOnly session cookie. Only a hash of the session token is stored. Someone signed in adds the other one with `/v1/auth/contact/request` and `/verify`, so both lead to the same account.
3. `GET /v1/shops/availability?subdomain=` checks a name against format rules, the reserved list and existing shops.
4. `POST /v1/shops` creates the shop, makes the user its owner, starts a 14-day Starter trial and grants 30 AI credits, in one transaction.
5. The storefront reads the Host header, looks the shop up with `GET /v1/public/shops/:subdomain`, and renders it.

## How orders work

1. The buyer's browser posts to `POST /v1/public/shops/:subdomain/orders`. Only `/v1/public` accepts calls from other sites, and it never reads the session cookie.
2. The API locks the shop row, works out prices and delivery from the database, takes stock, and gives the order the shop's next number, in one transaction.
3. Each form sends a random `idempotencyKey`, so a double tap or a retry returns the first order.
4. Sellers move orders with `POST /v1/shops/:shopId/orders/:id/status`. The allowed steps are `ORDER_MOVES` in `@sellora/shared`. Cancelled and returned orders put stock back.

Production needs its own `PHONE_HASH_SECRET`; the API won't start without it. Changing it later empties the shared delivery history.

Uploaded photos are stored in `apps/api/.data/media` (`MEDIA_DIR`). That suits one machine only; with more, set `MEDIA_STORAGE=s3` and the `S3_*` values for Cloudflare R2 or another S3 storage.

## How pages work

A storefront page is a `PageSpec`: a theme and a list of sections, stored as JSON. Without one, buyers see `standardPage()`. Saving in the editor writes a draft; publishing adds a row to `page_versions` and points the page at it.

To add a section type:

1. Add its fields to `sectionSchema` and `SECTIONS_FOR` in `packages/shared/src/pages.ts`.
2. Draw it in `apps/storefront/components/sections.tsx`.
3. Add its name and form fields in `apps/console/components/section-fields.tsx`.

TypeScript reports the places you miss. The editor's preview works only when the storefront was built with the console's address (`NEXT_PUBLIC_CONSOLE_URL`); the Docker images take it from `DOMAIN`.

## Put it online

[docs/DEPLOY.md](docs/DEPLOY.md) goes from an empty server to a running service: settings, Cloudflare, backups, new versions and going back. `Dockerfile` makes one image per app, and `deploy/compose.yml` runs them all on one server.

## Conventions

- TypeScript everywhere; validate input with the zod schemas in `@sellora/shared`.
- Every shop-owned table has `shopId`; services always filter by it. Routes under `shops/:shopId` use `@ShopMemberOnly()`, and new ones go in the isolation test in `apps/api/test/commerce.e2e.spec.ts`.
- Money in integer paisa; times stored in UTC, shown in Asia/Dhaka.
