# Phase 1: Commerce core

Goal: a seller can run a shop end to end without AI. Scope comes from the [masterplan](MASTERPLAN.md), Product scope 2 to 5.

**Gate:** 5 pilot sellers take real orders, and Meta App Review is submitted.

## Built

- [x] Products: name, description, price, old price, photos, options with their own price and stock; live, hidden and archived
- [x] Categories buyers can browse, and product import from a spreadsheet (pasted cells or CSV, Bangla headings and digits too)
- [x] Customer list with order history, delivered and returned counts and money spent
- [x] Staff invited by phone number, as manager or order handler; one person can work in several shops
- [x] CSV download of orders, customers and products
- [x] Plan limits on products, staff and shops, all checked in one place (`PlansService`)
- [x] Couriers: Steadfast, Pathao, RedX and "another courier"; booking one order or many, status sync by webhook and every 30 minutes, cancelling a booking
- [x] Edit an order before it is booked, and record money paid in advance
- [x] Bulk status changes, invoices and packing slips (print or PDF)
- [x] Background jobs (`JobsService`): BullMQ, run inside the API in development and as `pnpm start:worker` in production
- [x] Photo upload: checked, resized, metadata (GPS) removed
- [x] Storefront in English or Bangla: product grid, product page, link previews; a shop with one product opens on it
- [x] Order form with cash on delivery, no account needed
- [x] Delivery charges: inside and outside Dhaka city, free above an amount
- [x] Orders: list, search, status steps, history, manual orders, stock taken and put back
- [x] Repeat-order warning and the buyer's history in this shop
- [x] Page templates: Simple, Launch, Boutique, Everyday, with wording in English and Bangla
- [x] Page editor with live preview: 13 section types, colours, fonts, corners, undo, drafts, publish and version history
- [x] Home page design, and a design per product
- [x] Cart for shops with several products, with one order for everything in it
- [x] Risk level on every order with the reasons in plain words, and a "To check" list
- [x] Bot signals: a hidden field, the time taken to fill in the form, and Cloudflare Turnstile once its keys are set. Shops with their own domain go without Turnstile, because its keys work on our addresses only
- [x] Console in English and Bangla
- [x] Buyers confirm an order on WhatsApp (built in Phase 3)
- [x] Photo storage on R2, or any S3 storage, next to the local folder used in development
- [x] SMS code before an order: never, for risky or large orders, or always. The seller chooses
- [x] Blocklist (phone, area, district), and a limit on items per order
- [x] Delivery history across all shops, shown as a percentage only
- [x] Incomplete orders: buyers who typed their phone and left, with one step to create the order
- [x] Roles: order handlers can't change products or settings
- [x] Page settings: own title, description and photo for shared links; sitemap for Google
- [x] Shop footer, returns page, Facebook Pixel, and a ready message asking risky buyers for an advance
- [x] Photos nothing uses are deleted after a week
- [x] Row-level security: PostgreSQL itself hides other shops during a seller's request

## Left

- [ ] **Try the three courier connections with real merchant accounts.** The formats come from the couriers' API guides and open-source clients; they are tested against recorded answers only
- [ ] A courier's own fraud check, once a merchant account shows what it offers
- [ ] Accounts for R2, the SMS gateway and Turnstile, and a server. The code is there; it has only run against stand-ins

## Decisions

- **"Inside Dhaka" means Dhaka city.** Couriers charge the outside rate for Savar or Keraniganj, so the district list has "Dhaka City" and "Dhaka, outside the city".
- **Orders in one shop are created one at a time** (a lock on the shop row). This prevents overselling and gaps in order numbers.
- **The buyer's form never sets a price.** The API works out every amount from the database.
- **Buyers never see exact stock**, only how many they can order, up to 20.
- **Product links never change**, even after a rename, so shared posts keep working.
- **Pages are data, not HTML** (`PageSpec` in `@sellora/shared`). Templates, the editor and, from Phase 2, the AI all write the same format, and the storefront draws it.
- **The home page's look is the shop's look.** A product page follows it unless the seller gives it its own.
- **Template wording makes no promises for the seller.** Return policies, delivery times and reviews start empty.
- **Drafts never leave the console.** The preview is the real storefront in a frame; it draws what the console sends and accepts messages from the console's address only.
- **A published page must be able to sell:** the home page needs its products, a product page needs exactly one order form.
- **A risk level never cancels an order.** It tells the seller whom to call. Only the seller's own blocklist can refuse one, and the buyer is told to call the shop.
- **SMS codes have a purpose.** A code sent for an order can't sign anyone in, and works in one shop only. Each code allows 5 tries.
- **Orders never get stuck on SMS.** Without a gateway, or after 200 codes in a day for one shop, orders arrive unconfirmed with their risk level.
- **The shared delivery history holds a keyed hash of the phone and two counts**, no shop or buyer details. It needs 3 finished orders before it says anything. One shop counts at most twice in each direction for a phone, so a dishonest seller can't ruin a buyer's record alone.
- **Buyers are told their number is saved** while they type. Sellers can switch this off. Unfinished orders are deleted after 30 days and SMS codes after 2.
- **Product text has one language**, whichever the seller writes. The second language comes with AI in Phase 2.
- **A booking is saved before the courier is called, and never sent twice.** If the courier doesn't answer, the seller is told to look in the courier's panel first, because the parcel may exist.
- **Courier webhooks only make us ask the courier.** What the message claims is ignored, so a forged one can't mark an order delivered.
- **A new order can't be booked.** The seller confirms it first, which is where risky orders get their call.
- **Booking doesn't change the order's status.** It becomes "With courier" when the courier reports it on the way, or when the seller marks it.
- **Workers are the API's code with another start command**, not a separate app: jobs need the same rules, plan limits and encryption as the routes.
- **Jobs only point at rows.** The state is in PostgreSQL, and a sweep every 5 minutes finds rows whose job was lost.
- **PostgreSQL is the second lock.** Services still filter by shop; if one forgets, the request's database role (`sellora_shop`) can't see other shops anyway. `scripts/migrate.sh` protects new tables, and a test fails if one is missed. Jobs, sign-in and public pages use the full role.
- **The Pixel sends no buyer details**, only products, amounts and counts. It never loads in the editor's preview.
