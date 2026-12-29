# Putting Sellora AI online

One server runs everything to start with: `deploy/compose.yml` starts the API, the background worker, the three websites, PostgreSQL, Redis and Caddy. Cloudflare stands in front for DNS, certificates and protection. When one server is no longer enough, the same images move to a managed host (see [Growing](#growing)).

| Address | Image | What it is |
| --- | --- | --- |
| `example.com`, `<shop>.example.com`, sellers' own domains | `storefront` | Public website and shops |
| `app.example.com` | `console` | Sellers |
| `admin.example.com` | `admin` | Your team |
| `api.example.com` | `api` | API, webhooks from Meta, couriers and SSLCommerz |
| none | `api` with `node dist/worker.js` | Background jobs |

## First time

You need a server in or near Singapore with Docker (4 GB memory or more, because it also builds the images), the domain on Cloudflare, and an SMS account or a Zoho Mail mailbox for the sign-in codes. Everything else can start switched off.

**1. Settings.** On the server, in a copy of this repository:

```bash
cp deploy/.env.example deploy/.env
```

Fill in `DOMAIN`, the five random values, and `SMS_API_KEY` or the Zoho values below. Keep `ENCRYPTION_KEY` and `PHONE_HASH_SECRET` in a password manager too: without the first every seller has to connect their couriers and Facebook again, and a new second one empties the shared delivery history. The API refuses to start with a missing or development value and says which one.

**2. DNS in Cloudflare.** Three `A` records to the server's address, all proxied: `example.com`, `*.example.com` and `origin.example.com`.

**3. Certificate.** In Cloudflare, SSL/TLS, Origin Server: create an origin certificate for `example.com` and `*.example.com`. Save it as `deploy/certs/origin.pem` and its key as `deploy/certs/origin.key`. Set the encryption mode to Full (strict). Let the server's firewall accept ports 80 and 443 from [Cloudflare's addresses](https://www.cloudflare.com/ips) only.

**4. Start.**

```bash
docker compose --env-file deploy/.env -f deploy/compose.yml up -d --build
```

Database changes run by themselves before the API starts. Then check:

```bash
curl https://api.example.com/v1/health
```

It answers `{"ok":true,"database":"up"}`. Open `https://app.example.com`, sign in and create a shop: it must open at its own address.

**5. Open the admin, and lock it.** Add yourself; it asks for a password. Run it again when someone forgot theirs:

```bash
docker compose --env-file deploy/.env -f deploy/compose.yml exec api node dist/admin/create.js you@example.com
```

Then put `admin.example.com` behind Cloudflare Access for your team's email addresses. A password alone can be guessed or leak.

**6. Backups.** Add this to the server's crontab (`crontab -e`), with your own path. It runs at 3:15 at night in Dhaka on a server set to UTC:

```
15 21 * * * cd /srv/sellora && sh deploy/backup.sh
```

Copy `deploy/backups` to another place every day, encrypted: it holds buyers' names and addresses. Try `deploy/restore.sh` on a spare server before the first real seller, not after the first accident.

## Turning things on

Change `deploy/.env`, then run the start command again.

| What | Values | Also needed |
| --- | --- | --- |
| Sign-in codes by email | `EMAIL_PROVIDER=zoho`, `ZOHO_MAIL_USER`, `ZOHO_MAIL_PASSWORD` | A mailbox in Zoho Mail and an app password for it. `ZOHO_MAIL_HOST=smtppro.zoho.com` for a paid organisation with its own domain. Port 587, because many hosting companies block 465. Set up SPF and DKIM for the domain in Zoho, or codes land in spam |
| Signing in without SMS | `SMS_PROVIDER=console` together with the row above | Sellers sign in by email only. Buyers aren't asked for a code, and staff can't be invited, because invitations go to phone numbers |
| Photos in R2 | `MEDIA_STORAGE=s3`, `S3_*`, `MEDIA_PUBLIC_URL` | A bucket with a public address such as `media.example.com`. Do this before the first real shop: photos already on the server don't move by themselves |
| AI | `AI_PROVIDER=claude`, `ANTHROPIC_API_KEY` | Run the evaluation in [PHASE-2.md](PHASE-2.md) first. `AI_DAILY_USD` and `AI_SHOP_MONTHLY_USD` stop runaway costs |
| Better pictures | `IMAGE_PROVIDER=photoroom`, `PHOTOROOM_API_KEY` | |
| Subscriptions | `PAYMENTS_PROVIDER=sslcommerz`, `SSLCOMMERZ_*`, `BILLING_EMAIL` | IPN address in their panel: `https://api.example.com/v1/billing/ipn`. Pay once in the sandbox before `SSLCOMMERZ_LIVE=true` |
| Facebook and WhatsApp | `META_PROVIDER=live`, `META_*` | App Review and the webhook address, see [PHASE-3.md](PHASE-3.md) |
| Sellers' own domains | `DOMAINS_PROVIDER=cloudflare`, `CLOUDFLARE_*` | Cloudflare for SaaS switched on, with `origin.example.com` as the [fallback origin](https://developers.cloudflare.com/cloudflare-for-platforms/cloudflare-for-saas/start/getting-started/) |
| Check for robots at sign-in and on the order form. Add your main domain to the widget at Cloudflare; shops with their own domain go without | `TURNSTILE_SECRET_KEY`, `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | Build the websites again |

`DOMAIN` and everything that starts with `NEXT_PUBLIC_` are written into the websites when they are built. After a change, start with `--build`. Staging and production need their own images for the same reason.

## New versions

GitHub builds all four images for every commit. Set the repository variable `DOMAIN` (and `TURNSTILE_SITE_KEY`, `SUPPORT_EMAIL` and `SUPPORT_PHONE` if you use them), and every commit on `main` that passes the tests is saved as `ghcr.io/<owner>/<repository>/<app>:<commit>`. The server then needs no building. Set `IMAGES=ghcr.io/<owner>/<repository>` (small letters) and `TAG=<commit>`, and run:

```bash
docker compose --env-file deploy/.env -f deploy/compose.yml pull
```

```bash
docker compose --env-file deploy/.env -f deploy/compose.yml up -d
```

Take a backup before a version with database changes. The API is away for a few seconds while it restarts; jobs wait in Redis and in the database, and nothing is lost.

**Going back:** set `TAG` to the earlier commit and run the same two commands. Database changes are not undone. Write each one so that the version before still works: add columns first, and remove old ones only a version later. If data itself is damaged, restore a backup.

## Keeping an eye on it

- Point an uptime check at `https://api.example.com/v1/health` and at one shop.
- Log lines with `ALERT` need a person: a payment that needs a look, SMS that don't leave, an AI account that stopped working, AI costs at the limit, a shop that couldn't be erased. The admin's overview shows the same failures and what waits for an answer.
- Read the log with `docker compose --env-file deploy/.env -f deploy/compose.yml logs -f api worker`.
- Every switch that matters in an emergency (new shops, AI, Facebook, WhatsApp, payments) is in the admin, and works within seconds.

There is no error tracker such as Sentry yet. Add one when the team grows.

## Growing

1. **Managed PostgreSQL and Redis.** Set `DATABASE_URL` and `REDIS_URL`. The database user must be allowed to create a role, because the first migration makes `sellora_shop`, which keeps shops apart. Redis needs the `noeviction` policy. Use the provider's point-in-time recovery instead of `backup.sh`.
2. **Photos in R2**, because two servers don't share a disk.
3. **More copies.** The API, the worker and the websites keep nothing in memory that another copy needs, except the limits per address, which each API copy counts by itself. Run them on any container host with the commands from `compose.yml`, and run the migration command once per release before the new API starts.
4. `TRUST_PROXY` is the number of proxies in front of the API: 2 for Cloudflare plus one load balancer. Too high a number lets callers make up their address.
