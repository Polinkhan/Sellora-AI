# Phase 4: billing and public launch

Goal: anyone can sign up, pay and get help without us. Scope comes from the [masterplan](MASTERPLAN.md), sections 6 and 9.

**Gate:** a paying seller renews for a second month. Needs the SSLCommerz account below, so the gate is still open.

## Plans and payments

- [x] 14-day trial, four plans, monthly or yearly
- [x] Start, renew early, move up at once for the difference, choose a smaller plan for the next period
- [x] Extra AI credits and SMS codes
- [x] One Growth or Pro plan covers several shops of the owner. They share its AI credits and SMS codes
- [x] Reminders by SMS, a week of grace, then the shop is paused: buyers see it closed, the seller can read and pay but change nothing. Nothing is deleted
- [x] Receipts to print

### Rules worth knowing

- A payment counts only when SSLCommerz says so to our own question. The browser coming back and the webhook only tell us to ask. A sweep asks again for payments whose answer got lost.
- A wrong amount, a payment marked as risky, or a plan that changed while the payment page was open puts the payment in `review` for a person.
- Buying a plan during the trial or the grace week keeps the days that are left. Credits of a new plan replace the old plan's monthly credits; bought credits stay.
- Buyers' orders get 20% room past the monthly limit, so a good day doesn't stop a shop.
- After moving to a smaller plan, products it has no room for stay on sale but can't be edited.
- `PAYMENTS_PROVIDER=off` means nobody can pay, so no plan runs out either.

### Turning on SSLCommerz

| Variable | Meaning |
| --- | --- |
| `PAYMENTS_PROVIDER` | `mock` (default): a pretend payment page. `sslcommerz`: the real one. `off`: "opens soon". Production refuses `mock` |
| `SSLCOMMERZ_STORE_ID`, `SSLCOMMERZ_STORE_PASSWORD` | From the SSLCommerz merchant panel |
| `SSLCOMMERZ_LIVE` | `false` for their sandbox, `true` for real money |
| `BILLING_EMAIL` | An address of ours. SSLCommerz insists on one for each payment |

Set the IPN address in their panel to `https://<api>/v1/billing/ipn`.

## Own domains

- [x] Growth and Pro shops open at their own domain. The subdomain keeps working beside it; search engines are told to show the own domain
- [x] The page shows the exact DNS record, and we check it by ourselves

The record must be a CNAME that names the shop's own subdomain. That proves who owns the domain, so nobody can take a name by asking first. A bare name like `rupkotha.com` becomes `www.rupkotha.com`, because most DNS companies can't point a bare name at another one. A record that is gone for three days closes the address again. On a smaller plan the domain sends visitors to the subdomain.

| `DOMAINS_PROVIDER` | Certificates |
| --- | --- |
| `mock` | None. Every record looks right. For development only |
| `dns` | The proxy in front of the storefront makes them. In Caddy: `on_demand_tls { ask https://<api>/v1/public/domains/check }` |
| `cloudflare` | Cloudflare for SaaS, with `CLOUDFLARE_ZONE_ID` and `CLOUDFLARE_API_TOKEN` (permission: SSL and Certificates, edit) |
| `off` | "Opens soon" |

## Platform admin

`apps/admin`, port 3002, for the Sellora AI team only.

- [x] Overview with what waits for a person, shops by plan, income, AI cost, failures of the last day
- [x] Find a shop by name, link, domain or phone. Close and reopen it, move its end date, change its plan, give credits
- [x] Payments that need a look: approve or mark as refunded
- [x] AI cost by day, plan, job, model and shop, next to the plan's price
- [x] "Report this shop" on every storefront, answered here
- [x] Switches that stop new shops, AI, Facebook posts, WhatsApp or payments for everyone within seconds
- [x] Every change needs a reason and goes in a log

Access: the team signs in with an email and password, kept apart from sellers in the `admins` table, with only a hash of the password. `pnpm admin:create you@example.com` adds someone or resets a forgotten password. They change it themselves under Password, which signs them out everywhere else. A seller's session never opens the admin. In production put the admin site behind one more lock, such as Cloudflare Access, because a password alone can be guessed or leak. The admin shows shops and money; buyers' names, orders and messages are not in it.

Refunds are only written down here. The money goes back in the SSLCommerz panel.

The library of page sections has no screen: sections are code in `packages/shared/src/pages.ts` and `apps/storefront/components/sections.tsx`.

## Public website

At the storefront's root domain: English at `/`, Bangla at `/bn`. The language goes along to the sign-up page.

- [x] Landing page with a real sample shop in it, drawn by the same code as sellers' shops
- [x] Prices, taken from `packages/shared/src/plans.ts`, so the website and the console can't disagree
- [x] Help answers, in `apps/storefront/lib/site/help.ts`. Menu names there must match the console
- [x] Terms and privacy, in `apps/storefront/lib/site/legal.ts`. **These are drafts: a lawyer must read both languages before launch**
- [x] Sitemap and robots file

The product photo in the samples is drawn, not photographed. Replace `apps/storefront/app/site/sample.webp` with a real one when there is one with permission.

## Closing and deleting

- [x] The owner closes a shop by typing its name. Buyers see it closed at once, and the owner gets an SMS
- [x] 30 days to open it again. Then products, orders, customers, photos, messages and connections are deleted, and accounts of people who are in no other shop
- [x] Payments stay, without the shop, because tax law asks for them
- [x] If the closed shop paid for the owner's other shops, the oldest of those carries the plan from then on
- [x] Helpers delete their own account in Settings
- [x] The team can plan the deletion of a shop that is paused or that we closed
- [x] Download everything as one JSON file, besides the three sheets

A test looks through every table that has a `shopId`, so a table added later is checked too.

## SMS

`SMS_PROVIDER=alpha` sends through [Alpha SMS](https://sms.net.bd/api) with `SMS_API_KEY`, and `SMS_SENDER_ID` for an approved sender name. Production refuses `console`, unless sign-in codes go by email (`EMAIL_PROVIDER=zoho`). Another company needs one small class like `apps/api/src/sms/alpha.ts`.

## Security review

Done in December 2026, on the code. **An outside test before launch is still a good idea.**

| Looked at | Result |
| --- | --- |
| One shop reaching another's data | Checked in code, in the database (row-level security) and by tests on every route |
| Requests from shop pages with a seller's session | Shops and console share a domain, so the cookie travels. Changes now need to come from the console or admin address |
| Pages in frames | Console and admin refuse all frames. The storefront allows its own editor preview only |
| Guessing login codes | 5 tries a code, 3 codes in 10 minutes, now also 12 codes a day for a phone |
| Programs asking for codes to run up the SMS bill | Limits per address and phone, and Cloudflare Turnstile once its two keys are set |
| Limits per address behind a proxy | `TRUST_PROXY` must be the number of proxies, or everyone shares one limit |
| Lost phone | "Sign out on all devices" in Settings |
| Known holes in packages | `pnpm audit` runs in CI, Dependabot each week. Exceptions with reasons are in `pnpm-workspace.yaml` |

The limits per address are kept in each API process. With several processes, each has its own count. The limits per phone and shop are in the database and hold everywhere.

## Not checked yet

- No SMS has been sent through Alpha SMS, and Turnstile was not tried with real keys
- No call to the real SSLCommerz has been made, not even its sandbox. The adapter in `apps/api/src/billing/payments.ts` follows their v4 documentation. Run a paid, a failed and a cancelled payment in the sandbox first
- No real domain has been connected, and Cloudflare for SaaS was not called
