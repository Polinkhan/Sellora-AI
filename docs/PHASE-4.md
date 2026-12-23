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

## Not checked yet

- No call to the real SSLCommerz has been made, not even its sandbox. The adapter in `apps/api/src/billing/payments.ts` follows their v4 documentation. Run a paid, a failed and a cancelled payment in the sandbox first
