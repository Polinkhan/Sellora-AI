# Sellora AI

One product photo in, a working online shop out: AI storefronts, Facebook posts, orders and courier booking for sellers in Bangladesh. The full plan is in [docs/MASTERPLAN.md](docs/MASTERPLAN.md).

**Current status:** the build follows the phases in the masterplan. What each phase built and what is left: [Phase 1, commerce core](docs/PHASE-1.md), [Phase 2, AI pages and copy](docs/PHASE-2.md), [Phase 3, Facebook and WhatsApp](docs/PHASE-3.md), [Phase 4, billing and launch](docs/PHASE-4.md).

## What's here

| Path | What it is |
| --- | --- |
| `apps/api` | NestJS API at `/v1`: phone OTP login, shops, products, photos, orders, page designs |
| `apps/console` | Next.js seller console: sign-up, products, orders, page editor, settings (port 3000) |
| `apps/admin` | Next.js admin for the Sellora AI team: shops, payments, reports, AI cost (port 3002, needs `PLATFORM_ADMINS`) |
| `apps/storefront` | The public website at the root domain, and Next.js storefronts with the cart and order form, served at `<shop>.<root domain>` (port 3001) |
| `packages/db` | Prisma schema and migrations (PostgreSQL) |
| `packages/shared` | Rules shared by API and console: phone numbers, money, districts, delivery charges, order steps, page format, themes, templates, input schemas |
| `packages/ui` | Design tokens (Tailwind v4 theme) |

## Run it locally

Needs Node 22+, pnpm 11 and Docker.

```bash
cp .env.example .env
pnpm install
pnpm db:up              # Postgres and Redis in Docker
pnpm db:deploy          # apply migrations
pnpm dev                # API :4000, console :3000, storefront :3001 (background jobs run inside the API)
```

The root scripts load `.env` for you. A new variable the apps need in development must also be listed under `dev.passThroughEnv` in `turbo.json`, or Turborepo drops it.

Then open http://localhost:3000. Login codes are printed in the API log (`SMS_PROVIDER=console`), so no SMS gateway is needed. Codes that confirm an order appear there too. After you create a shop, it's live at `http://<subdomain>.localhost:3001` (browsers send `*.localhost` to your own machine).

## Tests

```bash
pnpm test:setup         # creates the sellora_test database and migrates it
pnpm test
```

The API tests delete rows, so they refuse to run unless the database name ends in `_test`.

## How sign-up works

1. `POST /v1/auth/otp/request` sends a 6-digit code (max 3 per phone per 10 minutes, 5 minutes valid). Only a keyed hash of the code is stored.
2. `POST /v1/auth/otp/verify` checks it (max 5 tries), creates the user on first login, and sets an httpOnly session cookie. Only a hash of the session token is stored.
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

TypeScript reports the places you miss. In production, set `NEXT_PUBLIC_CONSOLE_URL` when building the storefront, or the editor's preview stays blank.

## Deploy images

```bash
docker build --build-arg APP=api -t sellora-api .     # also: console, storefront
# background jobs: the api image, started with `pnpm start:worker`
```

## Conventions

- TypeScript everywhere; validate input with the zod schemas in `@sellora/shared`.
- Every shop-owned table has `shopId`; services always filter by it. Routes under `shops/:shopId` use `@ShopMemberOnly()`, and new ones go in the isolation test in `apps/api/test/commerce.e2e.spec.ts`.
- Money in integer paisa; times stored in UTC, shown in Asia/Dhaka.
