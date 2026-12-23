# Phase 1: Commerce core

Goal: a seller can run a shop end to end without AI. Scope comes from the [masterplan](MASTERPLAN.md), Product scope 2 to 5.

**Gate:** 5 pilot sellers take real orders, and Meta App Review is submitted.

## Built

- [x] Products: name, description, price, old price, photos, options with their own price and stock; live, hidden and archived
- [x] Photo upload: checked, resized, metadata (GPS) removed
- [x] Storefront in English or Bangla: product grid, product page, link previews; a shop with one product opens on it
- [x] Order form with cash on delivery, no account needed
- [x] Delivery charges: inside and outside Dhaka city, free above an amount
- [x] Orders: list, search, status steps, history, manual orders, stock taken and put back
- [x] Repeat-order warning and the buyer's history in this shop
- [x] Roles: order handlers can't change products or settings

## Left

- [ ] Section library and ready-made templates (page specs, theme colours)
- [ ] Cart for shops with several products (the API already takes several items per order)
- [ ] Product categories and spreadsheet import
- [ ] Fake-order checks: bot protection, phone code for risky orders, blocklist, platform-wide delivery history, risk score
- [ ] Incomplete orders list
- [ ] Couriers: Steadfast, Pathao, RedX; booking and status sync
- [ ] Bulk actions, invoices and packing slips
- [ ] Customer list and staff invitations
- [ ] Console in Bangla
- [ ] Row-level security in PostgreSQL, before pilot sellers join
- [ ] Image storage on R2, an SMS gateway and a staging server (all need accounts)

## Decisions

- **"Inside Dhaka" means Dhaka city.** Couriers charge the outside rate for Savar or Keraniganj, so the district list has "Dhaka City" and "Dhaka, outside the city".
- **Orders in one shop are created one at a time** (a lock on the shop row). This prevents overselling and gaps in order numbers.
- **The buyer's form never sets a price.** The API works out every amount from the database.
- **Buyers never see exact stock**, only how many they can order, up to 20.
- **Product links never change**, even after a rename, so shared posts keep working.
- **Product text has one language**, whichever the seller writes. The second language comes with AI in Phase 2.
