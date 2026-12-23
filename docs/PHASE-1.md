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
- [x] Photo upload: checked, resized, metadata (GPS) removed
- [x] Storefront in English or Bangla: product grid, product page, link previews; a shop with one product opens on it
- [x] Order form with cash on delivery, no account needed
- [x] Delivery charges: inside and outside Dhaka city, free above an amount
- [x] Orders: list, search, status steps, history, manual orders, stock taken and put back
- [x] Repeat-order warning and the buyer's history in this shop
- [x] Page templates: Simple, Launch, Boutique, Everyday, with wording in English and Bangla
- [x] Page editor with live preview: 12 section types, colours, fonts, corners, undo, drafts, publish and version history
- [x] Home page design, and a design per product
- [x] Cart for shops with several products, with one order for everything in it
- [x] Risk level on every order with the reasons in plain words, and a "To check" list
- [x] Bot signals: a hidden field and the time taken to fill in the form
- [x] SMS code before an order: never, for risky or large orders, or always. The seller chooses
- [x] Blocklist (phone, area, district), and a limit on items per order
- [x] Delivery history across all shops, shown as a percentage only
- [x] Incomplete orders: buyers who typed their phone and left, with one step to create the order
- [x] Roles: order handlers can't change products or settings

## Left

- [ ] Section types from the masterplan not built yet: comparison table
- [ ] Page settings: Facebook Pixel ID, own title, description and share image
- [ ] Clean-up of uploaded photos no product or page uses
- [ ] Fake-order checks that need an account: Cloudflare Turnstile, a courier's own fraud check, WhatsApp confirmation (Phase 3)
- [ ] Instructions for an advance payment from high-risk buyers
- [ ] Limit what one shop can add to the shared delivery history, before launch (see Decisions)
- [ ] Couriers: Steadfast, Pathao, RedX; booking and status sync
- [ ] Bulk actions, invoices and packing slips
- [ ] Console in Bangla
- [ ] Row-level security in PostgreSQL, before pilot sellers join
- [ ] Image storage on R2, an SMS gateway and a staging server (all need accounts)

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
- **The shared delivery history holds a keyed hash of the phone and two counts**, no shop or buyer details. It needs 3 finished orders before it says anything. A dishonest seller could still add false returns for a number, so one shop's share needs a limit before launch.
- **Buyers are told their number is saved** while they type. Sellers can switch this off. Unfinished orders are deleted after 30 days and SMS codes after 2.
- **Product text has one language**, whichever the seller writes. The second language comes with AI in Phase 2.
