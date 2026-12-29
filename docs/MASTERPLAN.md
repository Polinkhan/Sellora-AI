# Sellora AI Masterplan

Dec 5, 2026 · Source: [Sellora AI Masterplan](https://claude.ai/artifact/1puExSQyS2UGkdXGrhWqV1)

## Where it stands

December 24, 2026. The code for Phases 0 to 5 is written and tested, with sellers' own domains from Phase 6. Everything that needs an account at another company was built against a stand-in and still has to be tried with the real one: Meta, SSLCommerz, the couriers, the SMS company, Claude, Photoroom, R2 and Cloudflare. The gates in the Roadmap need real sellers, so none of them has been passed.

What each phase built and where it differs from this plan: [Phase 1](PHASE-1.md), [2](PHASE-2.md), [3](PHASE-3.md), [4](PHASE-4.md), [5](PHASE-5.md). How to put it online: [DEPLOY.md](DEPLOY.md).

## Executive summary

Sellora AI turns one product photo and a short description into a working online business for Bangladeshi sellers. Sellers get an AI-built storefront, ready-to-post Facebook content, WhatsApp order messages, order management and courier booking, all for a monthly subscription paid in bKash, Nagad or card.

**Name:** Sellora AI (say it se-LO-ra). **Tagline:** “Sellora AI — একটা ছবি, পুরো দোকান” (one photo, a whole shop). Other businesses outside Bangladesh use the name Sellora, including a Nigerian store builder at sellora.ng, so the “AI” and the Bangla tagline are part of the brand, not optional.

Most small sellers in Bangladesh already sell through Facebook pages and take orders over Messenger, WhatsApp or the phone. Their buyers find carts, logins and checkout steps confusing, and pay cash on delivery. The platform keeps that habit and removes the manual work around it: no cart, no buyer account, one order form, and every order lands in one dashboard ready for the courier.

### Product principles

1. **One input, whole business.** A photo and a few lines produce the storefront, the post images and the captions. The seller edits; they never start from a blank page.
2. **AI composes, it does not write code.** Pages are assembled from a tested library of sections, so every page loads fast, works on phones and stays editable.
3. **Buyers never sign up.** A one-page order form with name, phone, address and quantity, cash on delivery by default.
4. **Official integrations only.** Facebook Pages API, WhatsApp Business Platform and courier APIs. A feature the seller cannot connect officially stays switched off.
5. **The platform never holds a seller's money.** Subscriptions are the only payment it takes. Ad budgets and cash-on-delivery money stay between the seller, Meta and the courier.
6. **Useful without AI.** The Basic plan runs on templates and manual editing, so the core business works even if AI is off.
7. **Bangla and English as equals** in the seller console, the storefronts and every generated caption.

### Who builds it

The product owner builds version 1 with Claude, phase by phase from this plan. A team of six engineers joins after launch for new features and maintenance, so the code, docs and conventions are written for handover from day one.

## Market and competitors

The market is large and already served by store builders, but none of them turns a single photo into a full storefront plus ready-to-post marketing. Future Startup reports over 300,000 businesses selling through Facebook in Bangladesh ([source](https://futurestartup.com/2025/10/06/zatiq-building-an-integrated-e-commerce-platform-for-small-businesses-in-emerging-markets/)). The strongest local player, Zatiq, claims 150,000+ merchants.

| Product | What it does | Price | Where we differ |
| --- | --- | --- | --- |
| [Zatiq Easy](https://www.zatiqeasy.com/pricing) (Bangladesh) | Store builder, order and inventory tools, courier integration (Pathao, RedX, Steadfast), own payment and courier services, AI help for product images and descriptions | Free; Starter ৳599, Pro ৳1,099, Growth ৳2,499 a month; plus a per-order fee on some plans (5% physical goods on Free) | We generate the whole page design, not just text inside a theme. No per-order fees. Single-product landing pages are the default, not an add-on |
| [DeshiCommerce](https://futurestartup.com/2024/10/07/deshicommerce-ecommerce-solution-story/) (Bangladesh) | SaaS store builder with RedX, Pathao and bKash integration; customization sold as a service | ৳500, ৳2,000 and ৳4,000 a month (2024) | Same as above; much smaller user base |
| SeloraX (Bangladesh) | Store builder with AI texts and order tools, sold with support | About ৳2,999 to ৳9,999 a month | Lower price, whole pages from one photo. The name is close to ours, which can confuse buyers and matters for the trademark check |
| Pathao Commerce (Bangladesh) | Store builder from the courier company, tied to its own delivery | New in this market | We work with every courier, so a seller can change or mix them |
| Bitcommerz (Bangladesh) | Bangla-first landing pages and order management for Facebook sellers | About ৳1,299 to ৳5,999 a month | AI builds the page and the posts, and orders are checked before they ship |
| Freelancer + WordPress | Landing page on WooCommerce with a Bangla order form, built per seller | One-off fee plus hosting | We replace the freelancer: minutes instead of days, and marketing content included |
| Global AI site builders (Durable, Wix AI, Shopify Magic) | Generate a website from a prompt | USD 15–40 a month | Built for card checkout and Western shops; weak Bangla; no cash on delivery or local couriers |
| Social content AI (Predis.ai, AdCreative.ai, Canva) | Generate ad images and captions | USD 20–40 a month | Content only, no storefront or orders |
| Meta's own AI ad tools | Generate ad variations inside Ads Manager | Free with ad spend | Only works once the seller is in Ads Manager; we feed them the product images and copy to use there |

Prices for global tools are approximate, from memory; local prices are from the linked pages, or were read in December 2026 and can change.

What the local sites look like: all of them use the same kit of blue or purple gradients, icon cards and dashboard collages. Sellora AI is built around large product photos and calm surfaces instead, so it is recognised at a glance.

### Our position

- **Fastest start:** photo + description → live page and posts in under 10 minutes.
- **Designed per product:** AI picks layout, colours and sections that suit the product, so two sellers never get the same-looking page.
- **Subscription only:** no per-order commission, ever. This is a clear message against Zatiq's free-plan fees.
- **Bangla-native copy** written for Facebook buyers, not translated English.
- **Fake-order protection built in**, the pain existing sellers feel most.

The risk is that Zatiq adds full AI page generation. The answer is speed and depth: a better generation pipeline, better Bangla copy, and marketing features they do not focus on.

## Target users and onboarding

The platform serves two kinds of seller, and the first onboarding question sorts them: **"Are you starting a new business, or already selling?"** The answer sets defaults, not limits. Every seller can reach every feature their plan includes.

|  | New seller | Existing seller |
| --- | --- | --- |
| Who | Starting with one trending product, often a student, homemaker or side-business owner | Already selling on a Facebook page or profile, taking orders by Messenger, WhatsApp or phone |
| Main fear | Not knowing where to start | Losing time to manual order handling and fake orders |
| First screen after sign-up | "Add your first product": photo + description, AI builds the page | "Bring your business": shop name, logo, existing page, product list |
| Default storefront | Single-product landing page | Multi-product store |
| Guidance | Step-by-step checklist, tooltips on, short Bangla video tips | Checklist collapsed, bulk product entry, order import from a spreadsheet |
| Marketing help | "How to boost your first post" guide with a suggested budget range | Post calendar and best-time-to-post hints |
| Courier | Explains cash on delivery and how couriers settle payments | Connect existing Steadfast, Pathao or RedX merchant account |

### Onboarding steps (both paths)

1. Sign up with phone number and OTP (email optional). Pick language: বাংলা or English.
2. Answer the new-or-existing question, then business category (fashion, gadgets, beauty, food, home, other).
3. Choose a shop name; the subdomain `shopname.<platform-domain>` is reserved at once.
4. Add the first product: one photo, a few lines of description, price, optional stock.
5. AI generates the storefront, three post images and captions (Basic plan: pick a template and fill it in).
6. Preview, edit, publish. The storefront is live in under 10 minutes.
7. Connect channels when ready: Facebook Page, WhatsApp Business, courier account. Each is optional and can be done later.

### Buyers

Buyers never create accounts. They land on the storefront from a Facebook post or a shared link, read the page in Bangla or English, and fill one form: name, phone, address, district/area, quantity, optional note. They confirm with a phone OTP when the seller turns fraud checks on (see Fake-order protection).

## Product scope

Version 1 has nine modules. Each module below lists what ships in the first release; later additions are in the Roadmap.

### 1. Accounts and shops

- Phone + OTP sign-up, or email + OTP. No passwords; Google sign-in later.
- One account can own several shops (each shop = its own subdomain, products, orders, subscription).
- Staff members per shop with roles: Owner, Manager, Order handler. Role limits by plan.
- Language switch (বাংলা / English) for the console; separate language setting for the storefront.

### 2. Products and catalog

- Product: name, description, price, compare-at price, the seller's own cost (never shown to buyers), stock, variants (size, colour), images, category.
- Bulk add from a spreadsheet for existing sellers.
- AI image tools: background removal, clean-up, lifestyle backgrounds (AI plans).
- Delivery charge rules: inside Dhaka, outside Dhaka, free above an amount.

### 3. Storefront builder

- Two storefront types: **single-product landing page** and **multi-product store** (home, category, product, order page).
- Built from a **section library**: hero, benefits, feature grid, gallery, video, reviews, comparison, FAQ, guarantee, countdown offer, order form, footer. Each section has several layout variants.
- **AI generation:** from the product photo and description, AI picks sections, writes copy in Bangla and/or English, chooses a colour palette and fonts from the photo, and fills the page.
- **Manual mode (Basic plan):** pick a ready-made template, fill in fields.
- Visual editor: reorder, hide and duplicate sections; edit text inline; swap images; change theme colours. "Regenerate this section" button on AI plans.
- Page settings: Facebook Pixel ID, SEO title and description, Open Graph image (used when the link is shared).
- Published at `shopname.<platform-domain>`, server-rendered for speed and link previews. Growth and Pro can also use the seller's own domain.

### 4. Orders

- One-page order form: name, phone, address, district/area, quantity, variant, note. No cart for landing pages; a simple cart for multi-product stores.
- Order statuses: New → Confirmed → Packed → Handed to courier → Delivered / Returned / Cancelled.
- Order list with filters, search, bulk actions, invoice and packing-slip printing.
- Manual order entry for orders taken by phone or Messenger.
- Incomplete-order capture: the form saves phone and name as the buyer types, so the seller can call buyers who left.
- Order tracking for buyers with their phone number and order number.
- Reviews, only from buyers whose parcel was delivered, shown after the seller has read them.
- Promo codes: percent, taka or free delivery, with limits.
- Customer list built from orders, with order history and delivery success rate.

### 5. Courier

- Connect the seller's own Steadfast, Pathao and RedX merchant accounts with their API credentials.
- Book a delivery from an order in one click, or in bulk.
- Tracking numbers stored on the order; status synced automatically from the courier.
- Delivery charge and cash-on-delivery amount sent to the courier; the courier settles money directly with the seller.

### 6. Facebook

- Connect one or more Facebook Pages through Facebook Login.
- AI creates post sets per product: image(s) + caption + hashtags, in Bangla and/or English.
- Publish now or schedule to the Page.
- **Share Kit** for sellers who use a personal profile: share link with rich preview, copy caption, download images, native share sheet on phones.
- **Boost guide:** step-by-step instructions and a suggested daily budget range for boosting a post in Meta's own tools. The platform never touches the ad budget.

### 7. WhatsApp

- Connect a WhatsApp Business number through Meta's Embedded Signup. Without it, WhatsApp features stay off.
- Automatic messages to buyers: order received, order confirmed, shipped with tracking link, delivered.
- Shared inbox for buyer replies inside the console.
- Click-to-WhatsApp button on storefronts.

### 8. Marketing (top plan)

- Content calendar with AI-planned posts for the month.
- Auto-replies to Facebook comments ("price?" → price + order link).
- Messenger order bot that answers common questions and sends the order link.
- Win-back and retargeting: WhatsApp template campaigns to past buyers; Pixel audiences guidance.
- Analytics: page visits, order conversion, best posts, delivery success by area, and profit after goods, courier, discounts and returns.

### 9. Billing and platform admin

- Subscription plans, AI credits, invoices, renewal reminders, grace period.
- Super-admin console for the platform team: shops, plans, payments, AI usage and cost, abuse reports, feature flags, section-library management.

## Subscription plans

Four paid plans, priced in taka, with AI sold as monthly credits so AI cost never exceeds plan revenue. Basic has no AI at all. Prices below are proposals to test with early sellers, set to sit around Zatiq's range without per-order fees.

|  | Basic | Starter | Growth | Pro |
| --- | --- | --- | --- | --- |
| Price / month | ৳499 | ৳999 | ৳1,999 | ৳3,999 |
| Price / year (2 months free) | ৳4,990 | ৳9,990 | ৳19,990 | ৳39,990 |
| AI credits / month | 0 | 150 | 400 | 1,000 |
| Storefront building | Templates only | AI + templates | AI + templates | AI + templates |
| Shops | 1 | 1 | 2 | 5 |
| Products | 30 | 200 | 1,000 | Unlimited |
| Orders / month | 300 | 1,500 | 5,000 | Unlimited |
| Staff accounts | 1 | 2 | 5 | 15 |
| Courier connections | 1 | All | All | All |
| Facebook | Share Kit | Page publishing + scheduling | Same | Same |
| WhatsApp | Off | Order notifications | Notifications + inbox | Notifications + inbox + campaigns |
| Fake-order protection | Basic checks | Full | Full | Full |
| Promo codes, reviews, order tracking | Yes | Yes | Yes | Yes |
| Marketing suite (calendar, auto-replies, Messenger bot, retargeting, analytics) | No | No | No | Yes |
| Support | Help centre | Chat | Chat | Priority chat + onboarding call |

- **Free trial:** 14 days of Starter with 30 AI credits, no payment details needed.
- **Credit top-ups:** 100 credits for ৳299, valid 90 days. Monthly credits do not roll over.
- **WhatsApp message fees** are charged by Meta to the seller's own WhatsApp Business account, not by us.
- **Downgrade rule:** data is never deleted on downgrade; extra shops and products become read-only.
- **SMS OTP quota for buyer verification:** Starter 300, Growth 1,000, Pro 2,000 messages a month; SMS top-ups beyond that.

### What a credit buys

| Action | Credits |
| --- | --- |
| Generate a full storefront page | 20 |
| Regenerate one section | 2 |
| Post set: 3 images + captions + hashtags | 15 |
| One extra post image, drawn from the product's photos | Free |
| Content calendar (Pro), for each planned post | 5 |
| Messenger bot (Pro), for each answer | 1 |
| Caption or description rewrite | 1 |
| Background removal / clean-up | 1 |
| Lifestyle background for a product photo | 3 |

Starter's 150 credits cover, for example, 2 new storefronts and 7 post sets a month. Credit values are tuned against real AI cost after launch (see Running costs).

## High-level architecture

Three Next.js apps talk to one NestJS API; anything slow or external (AI, posting, WhatsApp, courier, billing) runs as a queued job in workers, so the console and storefronts stay fast even when a provider is slow.

```mermaid
flowchart TB
  seller[Seller<br/>phone or laptop] --> cf
  buyer[Buyer<br/>from a Facebook post or link] --> cf
  team[Platform team] --> cf
  cf[Cloudflare<br/>DNS, wildcard SSL, firewall, CDN, image resizing]
  cf --> console[Seller console<br/>app.domain · Next.js]
  cf --> store[Storefronts<br/>shop.domain · Next.js SSR]
  cf --> admin[Platform admin<br/>admin.domain · Next.js]
  console --> api
  store --> api
  admin --> api
  api[API · NestJS<br/>auth, shops, catalog, pages, orders,<br/>courier, social, billing, credits]
  api --> data
  api -- jobs via Redis queue --> workers
  subgraph workers[Workers · BullMQ]
    w1[ai] ~~~ w2[social] ~~~ w3[whatsapp] ~~~ w4[courier] ~~~ w5[billing]
  end
  subgraph data[Data]
    pg[(PostgreSQL · row security)]
    redis[(Redis · queues, cache)]
    r2[(R2 · images)]
  end
  workers --> data
  workers -- official API calls --> ext
  subgraph ext[External services]
    claude[Claude API] ~~~ img[Image model] ~~~ meta[Meta: Pages, WhatsApp, Messenger]
    couriers[Couriers: Steadfast, Pathao, RedX] ~~~ ssl[SSLCommerz] ~~~ sms[SMS gateway]
  end
  ext -- events: delivery status, messages, payments --> wh[Webhook receiver<br/>verifies signatures, stores raw event, queues it]
  wh --> redis
```

Incoming events from Meta, couriers and SSLCommerz land in the webhook receiver, which stores each one and puts it on the Redis queue for the workers. The API and workers share the same PostgreSQL database, Redis and R2 storage.

| Component | Responsibility | Scales by |
| --- | --- | --- |
| Storefronts | Render published page specs, take orders, send events to Pixel | More containers; Cloudflare caches pages |
| Seller console | Everything the seller does: products, pages, orders, posts, settings | More containers |
| Platform admin | Shops, plans, payments, AI cost, abuse, section library | Single instance |
| API | Business rules, tenant checks, credits, writes to the database, puts jobs on queues | More containers (stateless) |
| Workers | AI pipeline, Facebook posting, WhatsApp sends, courier booking and sync, renewals | More workers per queue; AI queue scaled on its own |
| Webhook receiver | Fast, signature-checked intake of external events | More containers |
| PostgreSQL | Source of truth with row-level security | Bigger instance, then read replicas |
| Redis | Queues, cache, rate limits | Bigger instance |
| R2 | Original and generated images | Managed by Cloudflare |

## Data flow diagrams

Five flows carry almost all data through the system. In each, the console and storefront only write to the API; anything slow or external happens in workers.

### 1. Sign-up and onboarding

```mermaid
flowchart LR
  a[1 · Sign up<br/>phone number + OTP] --> b[2 · Language, category<br/>Bangla or English; product type]
  b --> c{3 · New or existing?<br/>sets defaults, not limits}
  c -- new --> n[New seller<br/>landing page, guided checklist]
  c -- already selling --> e[Existing seller<br/>store, bulk product import]
  n --> d[4 · Shop name<br/>subdomain reserved at once]
  e --> d
  d --> f[5 · First product<br/>photo, description, price]
  f --> g[6 · Build the page<br/>AI, or a template on Basic]
  g --> h[7 · Preview and publish<br/>live in under 10 minutes]
  h -. optional, any time later .-> i[8 · Connect channels<br/>Facebook, WhatsApp, courier]
```

The new-or-existing answer only changes defaults (store type, checklist, guidance). Data written: `users`, `shops`, `shop_members`, `subscriptions` (trial), `products`, `media`, `pages`, `page_versions`.

### 2. AI generation

```mermaid
flowchart LR
  a[1 · Upload<br/>photo + a few lines of text] --> b[2 · Reserve credits<br/>API queues the AI job]
  b --> c[3 · Image intake<br/>quality check, cut-out]
  c --> d[4 · Product brief<br/>Claude reads photo and text]
  d --> e[5 · Page spec<br/>sections, copy, theme as JSON]
  e --> f[6 · Validate<br/>schema and policy checks]
  f --> g[7 · Visual assets<br/>image model + our text overlay]
  g --> h[8 · Save version<br/>PostgreSQL and R2]
  h --> i[9 · Preview and publish<br/>seller edits or regenerates]
  f -. failure .-> r[Credits refunded]
```

The console shows each step's progress live. Data written: `ai_jobs`, `credit_ledger`, `media`, `page_versions`; the Basic plan skips steps 2–7 and starts from a template spec.

### 3. Social publishing

```mermaid
flowchart TB
  a[1 · Post set ready<br/>images, captions, link] --> b{2 · Where to post?<br/>is a Page connected?}
  b -- Page connected --> p[Page publishing<br/>post now or schedule]
  p --> w[Social worker<br/>Pages API, saves post ID]
  b -- no Page --> k[Share Kit<br/>copy caption, save images, share link]
  k --> m[Seller shares<br/>on their personal profile]
  w --> t[3 · Buyer taps the post<br/>opens the storefront]
  m --> t
  t --> o[4 · Order placed<br/>lands in the order list]
```

The storefront link carries UTM tags, so orders are credited to the post that brought them. Boosting happens in Meta's own tools, guided by the console. Data written: `posts`, `social_accounts` (token refresh), `orders.source`.

### 4. Order lifecycle

```mermaid
flowchart LR
  a[1 · Order form<br/>buyer, no account needed] --> b[2 · Risk checks<br/>duplicates, history, score]
  b --> c[3 · Verify if risky<br/>OTP or WhatsApp confirm]
  c --> d[4 · Order list<br/>seller confirms or cancels]
  d --> e[5 · Book courier<br/>Steadfast, Pathao or RedX]
  e --> f[6 · Handed to courier<br/>tracking code saved]
  f --> g[7 · Status sync<br/>courier webhooks or polling]
  g --> h[8 · Buyer updates<br/>WhatsApp: shipped, delivered]
  h --> i[9 · Delivered or returned<br/>feeds delivery history]
```

Low-risk orders go straight to the order list; medium and high risk wait at step 3. Data written: `orders`, `order_events`, `customers`, `shipments`, `messages`, and the hashed delivery-history table.

### 5. Subscription billing

```mermaid
flowchart LR
  a[1 · Choose plan<br/>trial ends or seller upgrades] --> b[2 · Pay<br/>SSLCommerz: bKash, Nagad, card]
  b --> c[3 · Validate payment<br/>IPN + validation API]
  c --> d[4 · Activate<br/>plan, limits, monthly credits]
  d --> e[5 · Reminders<br/>7 and 3 days before renewal]
  e --> f{6 · Renewal date}
  f -- paid --> d
  f -- unpaid --> g[7 · Grace period<br/>7 days, banner, all features]
  g --> h[8 · Paused<br/>shop closed, console read-only]
  h --> i[9 · Data kept 90 days<br/>pay any time to resume]
  g -. pays .-> d
  h -. pays .-> d
```

Automatic recurring debit is limited in Bangladesh, so renewal is a reminder plus a one-tap payment link. Yearly plans reduce how often sellers need to pay. Data written: `subscriptions`, `payments`, `credit_ledger` (monthly grant), `audit_log`.

## Tech stack and infrastructure

TypeScript everywhere, in one Turborepo monorepo, running as Docker containers in Singapore behind Cloudflare. The choice favours one builder working with Claude now and six engineers joining later: one language, shared types, few moving parts.

| Layer | Choice | Why |
| --- | --- | --- |
| Seller console | Next.js (App Router), Tailwind CSS, a small design system of our own | Product owner's preference; fast to build dashboards |
| Storefronts | Separate Next.js app, server-rendered, served on `*.<platform-domain>` | Fast first load on mobile data; Open Graph tags for Facebook previews; isolated from console deploys |
| API | NestJS (REST) | Module per domain, dependency injection, guards for tenant checks; easy for a team to navigate |
| Background jobs | BullMQ workers on Redis | AI jobs, posting, WhatsApp sends, courier sync, reminders; retries and scheduling built in |
| Database | PostgreSQL 16 with Prisma ORM | Relational data (orders, shops, plans); row-level security for tenant isolation |
| Queues | Redis | Background jobs. Sessions and limits per phone are in PostgreSQL |
| File storage | Cloudflare R2 | No egress fees for product images. Two sizes are made at upload |
| Edge | Cloudflare DNS, wildcard SSL, WAF, caching | Subdomains for every shop; Cloudflare for SaaS custom hostnames for seller domains |
| Auth | Phone OTP + sessions in httpOnly cookies | Simple, secure, fits Bangladesh phone-first users |
| Validation | Zod schemas in a shared package | Same rules in console, API and AI output checks |
| AI | Anthropic TypeScript SDK; image provider behind an interface | See AI generation pipeline |
| Observability | `ALERT` lines in the log, failures in the platform admin, a health address for uptime checks. Later Sentry and Grafana Cloud | One place to see failures in jobs and webhooks |
| CI/CD | GitHub Actions: type-check, tests, build and save images | A server runs a version by its commit; going back is the same step |
| Hosting | First one server in Singapore with Docker Compose. With growth, the same images on AWS ECS Fargate or DigitalOcean App Platform, with managed Postgres and Redis | Closest major region to Dhaka; cheap to start, nothing to rewrite later |

### Repository layout

```
apps/
  console/        Next.js seller console (app.<domain>)
  storefront/     Next.js: the public website (<domain>) and every shop (*.<domain>)
  admin/          Next.js platform admin (admin.<domain>)
  api/            NestJS API, webhook receiver, AI prompts and integrations, and BullMQ workers (one codebase, two start commands)
packages/
  db/             Prisma schema and migrations
  ui/             Shared design system
  shared/         Rules, zod schemas, page format, templates, plans
deploy/           Docker Compose, Caddy, backup and restore
```

### Environments

- **Local:** Docker Compose with Postgres and Redis, photos in a folder, and stand-ins for every outside company.
- **Staging:** full copy on smaller instances, Meta test app, courier sandboxes, SSLCommerz sandbox.
- **Production:** one server with daily backups to start with. With growth, two instances per service and 30-day point-in-time recovery.

### Domains

- `<domain>` public website: product, prices, help, terms and privacy.
- `app.<domain>` seller console, `admin.<domain>` platform admin, `api.<domain>` API.
- `<shop>.<domain>` storefronts. Reserved names (app, admin, api, www, mail, help) are blocked at sign-up.
- Sellers' own domains for storefronts only, checked by CNAME and served through Cloudflare for SaaS.

## AI generation pipeline

AI generation is a fixed pipeline of six steps run as background jobs, not a free-form agent. Each step returns validated JSON, and our own code turns that JSON into pages and images. This keeps output predictable, cheap and editable.

1. **Image intake.** Upload to storage, resize, check quality (blur, darkness, resolution) and warn the seller before spending credits. Remove the background.
2. **Product understanding.** Claude reads the photo and description and returns a *product brief*: category, buyer type, 3–5 key benefits, likely objections, price position, tone, colour palette taken from the photo, language(s).
3. **Page composition.** Claude receives the brief plus the *section catalog* (every section, its variants and the fields it needs) and returns a *page spec*: ordered sections, chosen variants, copy in Bangla and/or English, theme tokens (colours, font pair, corner style). Structured outputs force the JSON shape; Zod validates it again on our side.
4. **Visual assets.** An image model creates lifestyle backgrounds and scene shots around the cut-out product. **Text on images is never drawn by the image model**, which misspells Bangla. Our own renderer (sharp with Pango, because Satori and resvg break joined Bangla letters) lays price, offer and headline text over the image using brand templates.
5. **Social copy.** Claude writes post captions, hashtags and a call to action with the storefront link, in both languages, in 3 tones to choose from.
6. **Policy and quality check.** Rules plus a short Claude pass flag banned products, medical or "guaranteed result" claims that Meta rejects, price mismatches and missing order details. Flagged items go to the seller with the reason.

### How pages are built from the spec

- The storefront app has a React component for every section variant. The page spec is just data: `{ sections: [{ type: "hero", variant: "split-image-left", props: {...} }, ...], theme: {...} }`.
- The visual editor edits the same spec. "Regenerate section" sends only that section plus the brief back to Claude.
- Every publish saves a spec version, so sellers can roll back.
- Basic-plan templates are hand-made page specs, so manual and AI pages share one renderer.

### Model choices

| Job | Model | Settings |
| --- | --- | --- |
| Product understanding, page composition, policy check | Claude Opus 5.6 (`claude-opus-5-6`) via the Anthropic TypeScript SDK | Adaptive thinking, effort `medium`; section catalog in a cached system prompt; structured outputs; server-side refusal fallback on |
| Captions, rewrites, hashtags | Claude Opus 5.6 | Effort `low` |
| Content calendar (Pro) | Claude Opus 5.6 | One plan at effort `medium`, then captions five at a time at effort `low`. Sellers wait for the result, so no batches |
| Messenger bot (Pro) | Claude Opus 5.6 | Effort `low`; answers only from the shop's own facts, hands over when unsure |
| Lifestyle images and post backgrounds | A third-party image model, chosen by a bake-off on 50 real products before Phase 2 | Behind an `ImageProvider` interface so it can be swapped |
| Background removal | Self-hosted open-source model or a low-cost API | Behind the same interface |

After launch, measure quality and cost on real jobs. A cheaper Claude model (Sonnet 5.6 or Haiku 5.5) for captions is a later decision for the product owner, made only if the eval shows no quality loss.

### Credits and job handling

- Credits are **reserved** when a job starts, **charged** on success, and **refunded** on failure.
- Jobs run on BullMQ with retries; the console shows live progress over server-sent events. Target: a full storefront in under 60 seconds.
- Every AI call logs model, tokens, cost, shop and job, so cost per shop and per plan is visible in the admin console.

### Quality evaluation

A fixed set of 50 sample products (fashion, gadgets, beauty, food, home) with expected outputs and a scoring rubric: correct Bangla, no invented claims, sensible section choice, readable on a phone. Every prompt or model change runs against it before release.

## Third-party integrations

Every integration uses the provider's official API with the seller's own account. Each one sits behind an adapter interface in the code, so a provider can be added or replaced without touching the rest.

| Integration | How the seller connects | What we do with it | Approvals we need first |
| --- | --- | --- | --- |
| [Facebook Pages API](https://developers.facebook.com/docs/pages-api/posts) | Facebook Login, picks the Page(s) | Publish and schedule photo posts (`/{page_id}/photos`, `/{page_id}/feed`); read comments for auto-replies (Pro) | Meta App Review for `pages_manage_posts`, `pages_read_engagement`, `pages_manage_engagement`, `pages_show_list`; Business Verification |
| Share Kit (personal profiles) | Nothing to connect | Share link via the [Share Dialog](https://developers.facebook.com/docs/sharing/reference/share-dialog), copy caption, download images, phone share sheet | None |
| WhatsApp Business Platform (Cloud API) | Meta Embedded Signup inside our console; seller owns the WhatsApp Business account and adds their own payment method in Meta | Order notifications (utility templates), shared inbox (service messages), campaigns (marketing templates, Pro) | Become a Meta Tech Provider; template approval per message type |
| Messenger (Pro) | Same Facebook Login, extra permission | Order bot and quick replies | App Review for `pages_messaging` |
| Steadfast | Seller pastes API key + secret from their merchant panel | Create consignments, track status, check balance | Merchant account (seller's) |
| Pathao Courier | Seller enters client ID/secret + merchant login | Create orders, price check, track status, city/zone/area lists | Merchant account (seller's) |
| RedX | Seller pastes API token | Create parcels, track status, area list | Merchant account (seller's) |
| SSLCommerz | Platform's own merchant account | Subscription payments by bKash, Nagad, Rocket, cards | Merchant onboarding with SSLCommerz |
| SMS gateway (local) | Platform's own account | Login OTP, buyer phone verification, renewal reminders | Sender ID registration with BTRC rules |

### Notes that shape the design

- **Facebook Share Dialog** accepts only a URL and one hashtag. It cannot pre-fill post text or attach an image; the image and title come from the storefront's Open Graph tags. That is why the Share Kit has a separate "copy caption" step.
- **Facebook posting works for Pages only.** Personal profiles are not supported by the Pages API.
- **WhatsApp is charged per delivered template message**, at a rate per category and country; messages from buyers are free ([source](https://developers.facebook.com/docs/whatsapp/pricing)). Since 1 October 2026 Bangladesh has its own rates (about $0.004 for an order message, about $0.08 for a marketing message), order messages are charged even inside the 24-hour window, and free-text replies are charged after the first 1,000 per number each month. Meta bills the seller's own account, so we never handle that money. The console shows an estimated monthly WhatsApp cost before a seller turns on notifications.
- **Courier APIs differ** in credentials, area lists and units (for example, weight in grams vs kilograms). A common `CourierAdapter` (`createShipment`, `getStatus`, `getAreas`, `estimateCharge`) hides this. Status is synced by webhook where offered, else polled every 30 minutes.
- **Webhooks from Meta and couriers** land on one ingestion service that verifies signatures, stores the raw event, and queues processing, so nothing is lost if a worker is down.
- **App Review takes weeks**, so the Meta app is submitted early in Phase 1, using a working demo of the posting flow.

## Core data model

One PostgreSQL database shared by all shops. Every shop-owned table carries `shop_id`, and row-level security policies stop one shop's queries from ever reading another's rows. The main tables:

| Table | Key fields | Belongs to |
| --- | --- | --- |
| `users` | phone, email, name, language, seller\_type (new / existing) | — |
| `shops` | name, subdomain, custom\_domain, category, logo, default\_language, status | owner user |
| `shop_members` | user\_id, role (owner, manager, order\_handler) | shop, user |
| `subscriptions` | plan, status (trial, active, grace, expired), period\_start, period\_end | shop |
| `payments` | amount\_bdt, method, sslcommerz\_tran\_id, status | subscription |
| `credit_ledger` | delta, reason (monthly grant, top-up, job reserve, job charge, refund), job\_id | shop |
| `products` | name\_bn, name\_en, description, price, compare\_price, stock, status | shop |
| `product_variants` | options (size, colour), price, stock, sku | product |
| `media` | r2\_key, kind (original, cutout, lifestyle, post), width, height | shop, product |
| `pages` | type (landing, home, product), slug, published\_version\_id | shop |
| `page_versions` | spec (JSON page spec), created\_by (ai / user), created\_at | page |
| `ai_jobs` | type, status, input, output, model, tokens\_in, tokens\_out, cost\_usd, credits | shop |
| `customers` | phone, name, addresses, order\_count, delivered\_count, returned\_count, risk\_score | shop |
| `orders` | number, customer\_id, items, subtotal, delivery\_charge, total, status, source (storefront, manual, messenger), risk\_flags | shop |
| `order_events` | status change, actor, note, timestamp | order |
| `courier_accounts` | provider, encrypted credentials, default pickup | shop |
| `shipments` | provider, consignment\_id, tracking\_code, cod\_amount, status | order |
| `social_accounts` | provider (facebook\_page, whatsapp), external\_id, encrypted token, expires\_at | shop |
| `posts` | product\_id, caption\_bn, caption\_en, media\_ids, scheduled\_at, status, external\_post\_id | shop |
| `channels`, `message_templates` | Connected Pages and numbers with encrypted tokens; message texts and their approval | shop |
| `conversations`, `messages` | One conversation per buyer and channel; direction, status, order\_id | shop |
| `webhook_events` | Raw events from Meta, kept 30 days | platform |
| `webhook_events` | source, raw payload, signature\_ok, processed\_at | — |
| `audit_log` | actor, action, entity, before, after | shop |

- Money is stored as integer paisa; all times in UTC, shown in Asia/Dhaka.
- Tokens and courier credentials are encrypted with a key held in the cloud secret manager, never in the database in plain text.
- `customers` is per shop. A separate, platform-wide **delivery history** table (hashed phone → delivered / returned counts) powers fake-order checks without sharing one shop's buyer details with another.

## Fake-order protection

Fake and prank orders cost cash-on-delivery sellers the courier fee on every returned parcel, so the platform scores every order before the seller ships it. Checks run in layers; the seller chooses how strict each shop is.

| Layer | Check | Action |
| --- | --- | --- |
| Form | Bangladeshi mobile format, required address fields, district/area from a list | Blocks invalid submissions |
| Form | Honeypot field, time-to-submit, Cloudflare Turnstile (invisible) | Blocks bots |
| Form | Same phone ordered the same product in the last 24 hours | Marks as duplicate, asks seller |
| Verify | Phone OTP by SMS before the order is placed (seller can turn on for all orders, high-value orders, or flagged orders only) | Only verified orders reach the list |
| History | Buyer's delivered vs returned count in this shop | Shown on the order |
| History | Platform-wide delivery success rate for the hashed phone number, across all shops | Shown as a percentage; no shop details shared |
| History | Courier-side fraud check where a courier offers one | Shown on the order |
| Rules | Seller blocklist (phones, areas), max quantity per order | Auto-cancel or hold |
| Score | Combined risk score: low / medium / high | High-risk orders wait for a confirmation call or WhatsApp confirmation before booking the courier |

- **Confirmation by WhatsApp:** for connected shops, medium-risk buyers get a "Confirm your order" button message. Confirmed orders move on automatically.
- **Partial advance (optional):** sellers can ask high-risk buyers to pay the delivery charge in advance through the seller's own bKash merchant number. The platform only shows the instruction; it never receives the money.
- **Incomplete orders** (phone entered, form not submitted) appear in a separate list for follow-up calls.
- Basic plan gets form checks and shop history; paid plans add OTP, platform-wide history and risk scoring.

## Security, privacy and compliance

The platform holds sellers' Facebook and WhatsApp tokens, courier credentials and buyers' phone numbers and addresses, so security is part of every phase, not a final step.

### Tenant isolation

- Every request resolves the shop from the session (console) or the subdomain (storefront) before any query.
- PostgreSQL row-level security with `app.shop_id` set per transaction, plus NestJS guards that check membership and role.
- Automated tests try cross-shop reads on every endpoint and must fail.

### Secrets and tokens

- Third-party tokens and credentials encrypted with envelope encryption: a data key per row, itself encrypted with one main key. The main key is a setting now and can move to a cloud key service without touching the data.
- Facebook long-lived Page tokens refreshed before expiry; a broken connection shows a reconnect banner instead of failing silently.
- Least-privilege permissions: we request only the Meta permissions each plan uses.

### Application security

- OWASP Top 10 checks in code review; dependency scanning (Dependabot, `pnpm audit`) in CI.
- Rate limits on login, OTP, order forms and AI endpoints (per IP, per phone, per shop).
- All webhooks verify signatures (Meta `X-Hub-Signature-256`, SSLCommerz IPN validation API, courier secrets).
- Uploaded images scanned for type and size, stripped of metadata, served from a separate domain.
- Seller-editable content is data in the page spec, never raw HTML, so storefronts cannot inject scripts. Custom tracking is limited to Pixel ID and similar fields.

### Privacy

- Buyer data belongs to the seller's shop; the platform uses it only to run the service and for hashed delivery-history checks.
- Clear privacy policy and terms in Bangla and English; a data-deletion endpoint as Meta requires for App Review.
- Shop data export at any time: orders, customers and products as CSV, and everything together in one file; account deletion removes personal data within 30 days.
- Bangladesh's personal data protection rules are still evolving; review the law before launch with local counsel.

### Meta platform compliance

- Follow Meta Platform Terms and WhatsApp Business messaging policy: opt-in recorded before marketing messages, an opt-out word honoured in every campaign.
- Product policy filter blocks items Meta prohibits (weapons, drugs, adult products and similar), protecting sellers' Pages from bans.

## Roadmap

Five build phases take the platform to public launch in about 19 weeks of focused work by the product owner with Claude; the engineering team joins at launch for the Pro suite and expansion. Each phase ends with something deployed and usable, and a gate that must pass before the next starts.

```mermaid
flowchart TB
  p0[Phase 0 · Foundation · 2 weeks<br/>Monorepo, CI/CD, staging, phone OTP login, shops and subdomains,<br/>database schema, design system, Meta developer app]
  p0 -- Gate: a new shop signs up and gets a live subdomain on staging --> p1
  p1[Phase 1 · Commerce core · 5 weeks<br/>Products, section library v1, template storefronts, order form,<br/>order management, fake-order checks, Steadfast / Pathao / RedX]
  p1 -- Gate: 5 pilot sellers take real orders · Meta App Review submitted --> p2
  p2[Phase 2 · AI generation · 5 weeks<br/>Product brief, page spec, visual editor, image tools, post sets,<br/>Share Kit, AI credit ledger, 50-product eval set]
  p2 -- Gate: 80% of eval products pass the quality rubric --> p3
  p3[Phase 3 · Facebook and WhatsApp · 4 weeks<br/>Page publishing and scheduling, WhatsApp Embedded Signup,<br/>order notifications, shared inbox, boost guide]
  p3 -- Gate: Meta App Review and WhatsApp templates approved --> p4
  p4[Phase 4 · Billing and public launch · 3 weeks<br/>SSLCommerz subscriptions, plans, trial, renewals, grace period,<br/>platform admin, security review, help centre]
  p4 == PUBLIC LAUNCH · about 19 weeks · team of six joins ==> p5
  p5[Phase 5 · Pro marketing suite · with the team<br/>Content calendar, comment auto-replies, Messenger bot,<br/>WhatsApp campaigns, analytics]
  p5 -- Gate: Pro plan live with paying sellers --> p6
  p6[Phase 6 · Expansion · later<br/>Custom domains (done in Phase 4), AI video, Instagram, seller mobile app]
```

Phase 1 alone is a sellable product (the Basic plan), so pilot sellers can use it while AI is built. Meta App Review is submitted at the end of Phase 1 because approval can take weeks.

### How each phase is built

1. Write a short phase spec from this plan: screens, API endpoints, tables, acceptance tests.
2. Build with Claude in small pull requests, each with tests.
3. Deploy to staging on every merge; demo to pilot sellers at the end of the phase.
4. Check the gate, fix what fails, then tag a production release.

## Running costs and unit economics

Every plan stays profitable even when a seller uses all their AI credits and SMS: worst-case gross margin runs from about 46% (Pro) to 84% (Basic). All figures are planning estimates in US dollars at an assumed ৳122 per dollar; replace them with measured costs after the first month.

### AI cost per action (Claude Opus 5.6 at $4 / $20 per million input / output tokens)

| Action | Credits | Estimated cost | Cost per credit |
| --- | --- | --- | --- |
| Full storefront (brief + page spec + policy check) | 20 | $0.15 | $0.008 |
| Post set: captions + 3 generated images + text overlay | 15 | $0.15 | $0.010 |
| One planned post on the calendar: caption + drawn picture | 5 | $0.02 | $0.004 |
| One Messenger answer | 1 | $0.01 | $0.010 |
| Caption or description rewrite | 1 | $0.01 | $0.010 |
| Background removal | 1 | $0.01 | $0.010 |
| Lifestyle background | 3 | $0.04 | $0.013 |

Planning rate: **$0.01 per credit.** Image prices assume about $0.04 per generated image; the image-model bake-off sets the real number.

### Worst-case margin per plan (all credits and SMS used)

| Plan | Revenue | AI | SMS (OTP) | Payment fee (\~2.3%) | Hosting share | Gross margin |
| --- | --- | --- | --- | --- | --- | --- |
| Basic ৳499 | $4.09 | $0 | $0.05 | $0.09 | $0.50 | 84% |
| Starter ৳999 | $8.19 | $1.50 | $0.74 | $0.19 | $0.50 | 64% |
| Growth ৳1,999 | $16.39 | $4.00 | $2.46 | $0.38 | $1.00 | 52% |
| Pro ৳3,999 | $32.78 | $10.00 | $4.92 | $0.75 | $2.00 | 46% |

SMS assumes ৳0.30 per OTP message and a monthly OTP quota of 300 (Starter), 1,000 (Growth) and 2,000 (Pro), with SMS top-ups beyond that. Average sellers will use far less than the quota, so real margins should be higher.

### Fixed monthly platform costs at launch (up to \~500 shops)

| Item | Estimate / month |
| --- | --- |
| App containers (console, storefront, API, workers, webhooks) | $150 |
| Managed PostgreSQL with backups | $60 |
| Managed Redis | $30 |
| Cloudflare Pro + R2 storage and Images | $40 |
| Sentry + Grafana Cloud | $50 |
| Domain, email, misc. | $20 |
| **Total** | **about $350** |

About 70 paying shops on an average plan cover the fixed platform costs. Salaries, marketing and Meta/SSLCommerz onboarding costs are outside this estimate.

### Cost controls

- Prompt caching on the section catalog and system prompts; the Batches API for non-urgent jobs.
- Hard monthly AI spend cap per shop and a platform-wide daily alert.
- Image results cached and reused when a seller regenerates text only.
- AI cost dashboard per plan in the admin console; credit prices reviewed monthly for the first 6 months.

## Risks and mitigations

| Risk | Likelihood | Impact | Mitigation |
| --- | --- | --- | --- |
| Meta App Review delayed or rejected | Medium | High: no Page publishing | Submit in Phase 1 with a polished demo and screencast; Share Kit works without approval, so launch is not blocked |
| AI pages look generic or wrong for some products | Medium | High: core promise fails | Rich section library with many variants; 50-product eval set; one-click regenerate; templates as fallback |
| Bangla copy quality poor | Medium | High | Bangla-specific prompts and examples; native-speaker review of the eval set; seller edits feed prompt fixes |
| AI cost higher than planned | Medium | Medium | Credits cap usage; per-shop spend limits; caching and batches; monthly credit-price review |
| Zatiq or others ship full AI page generation | Medium | Medium | Move fast on depth: marketing content, fake-order protection, no per-order fees |
| Courier API changes or downtime | Medium | Medium | Adapter per courier; webhook + polling; manual tracking entry as fallback |
| WhatsApp costs surprise sellers | Low | Medium | Cost estimate shown before enabling; Meta bills the seller directly |
| Low willingness to pay | Medium | High | Free trial; Basic plan at ৳499; show orders and revenue gained in the console |
| One-person build becomes a bottleneck | High | High | Strict phase scope; Claude for implementation and tests; conventions and docs written for the team's arrival |
| Account or data breach | Low | Very high | Row-level security, encrypted tokens, rate limits, audits before launch |
| Seller sells prohibited products and the Page gets banned | Medium | Medium | Product policy filter; clear terms; account suspension process |

## Open decisions and next steps

The software is ready to try. What is left needs people, accounts and money.

### Open decisions

- Domains and handles: register sellora.ai and sellora.com.bd, and reserve the Facebook, Instagram, YouTube and app-store names. File a Bangladesh trademark for Sellora AI (software and online retail services), checked by a local trademark agent.
- Final plan prices, after interviews with 10–20 sellers (new and existing).
- Image model, from the 50-product bake-off.
- Where to rent the first server (Singapore).
- SMS gateway provider and sender ID.
- Company registration and trade licence, needed for SSLCommerz merchant onboarding and Meta Business Verification.

### Next steps

- [x] Prototype every screen
- [x] Build Phases 0 to 5
- [ ] Register the domain, and follow [DEPLOY.md](DEPLOY.md) to put a staging copy online
- [ ] Open the accounts: SMS company, Meta Business and developer app, SSLCommerz merchant, courier test accounts, Anthropic, Photoroom
- [ ] Run the AI evaluation with real photos (Phase 2 gate), and pay once in SSLCommerz's sandbox
- [ ] Send the app to Meta for App Review; approval can take weeks
- [ ] Let a lawyer read the terms and the privacy page, and check the data protection rules
- [ ] Interview 10–20 sellers with the real app, then let 5 of them take real orders (Phase 1 gate)
- [ ] Set final prices and open to the public

## Sources

- [Zatiq Easy pricing](https://www.zatiqeasy.com/pricing)
- [Future Startup: Zatiq, building an integrated e-commerce platform (Oct 2025)](https://futurestartup.com/2025/10/06/zatiq-building-an-integrated-e-commerce-platform-for-small-businesses-in-emerging-markets/)
- [Future Startup: DeshiCommerce (Oct 2024)](https://futurestartup.com/2024/10/07/deshicommerce-ecommerce-solution-story/)
- [Meta: Share Dialog reference](https://developers.facebook.com/docs/sharing/reference/share-dialog)
- [Meta: Pages API posts](https://developers.facebook.com/docs/pages-api/posts)
- [Meta: WhatsApp Business Platform pricing](https://developers.facebook.com/docs/whatsapp/pricing)
