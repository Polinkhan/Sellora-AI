# Showing Sellora AI

`pnpm demo` builds a made-up shop called **Kolmi** in about 15 seconds: 16 products with real photos, two months of orders, Facebook posts, a WhatsApp inbox, campaigns and reports. All dates count back from now, so run it shortly before you show it.

It only replaces its own shop. Your other shops stay as they are. It refuses to run in production, or when real SMS, Facebook or payments are switched on.

## Before you start

1. Stop `pnpm dev` if it is running. Run `pnpm build`, then `pnpm start`. Pages open much faster this way than with `pnpm dev`.
2. In a second terminal, run `pnpm demo`.
3. Open http://localhost:3000 and sign in with **01700000001**. The code is printed in the terminal where `pnpm start` runs. Running `pnpm demo` again signs you out.
4. Open every page below once. It shows you early if something is missing.
5. Keep two windows ready: the console, and the shop at http://kolmi.localhost:3001, narrow like a phone.

## Eleven minutes

| Minutes | Show | Say |
| --- | --- | --- |
| 1 | http://localhost:3001, the website | One photo and a few lines become a shop, posts and orders. |
| 1 | **Home** in the console | Sales today, and what needs a person right now. |
| 1 | The shop, then the Red Garden shawl | A page made to sell. Buyers need no account and no advance payment. |
| 2 | **Place an order** in the shop with the promo code **KOLMI10** (from ৳1,500). Use any made-up name and 01300005555. Reload **Orders**. | It is there at once, with the discount. Open it: WhatsApp has already asked the buyer to confirm. |
| 1 | Confirm it and book the **Test courier**. After a minute press **Check status now**, after four it is delivered. | No copying addresses into the courier's website. |
| 1 | In the shop press **Track your order** on the thank-you page | The buyer sees every step alone. After delivery they can write a review, which waits for you in **Reviews**. |
| 1 | **Orders → To check** | A likely fake order is marked before anything is sent, with the reason. |
| 1 | **Posts**, then **Calendar** | Pictures and texts in Bangla or English, planned for the hour buyers order most. |
| 1 | **Inbox** | The price question was answered by itself. The buyer who wants 12 shawls is waiting for a person. |
| 1 | **Campaigns**, **Promo codes** and **Reports** | Which post, message and code brought which sales, and what the seller really keeps. |

To show the AI at work, open **Design**, choose a product and let AI build the page. Without an AI key the wording is a plain sample made from the product's own description. For real AI texts set `AI_PROVIDER=claude` and `ANTHROPIC_API_KEY` in `.env` and restart `pnpm start`. That is billed.

## Good to know

- Nothing leaves your computer. Facebook, WhatsApp, the courier, SMS and payments are test versions.
- "See on Facebook" leads nowhere, because the posts are not really there.
- Each number gets 3 sign-in codes in 10 minutes. If you see "Too many codes for this number", wait 10 minutes or run `pnpm demo` again. Stay signed in once you are in.
- To start over, run `pnpm demo` again.
- The photos have free licences. Who took them is in [apps/api/demo/CREDITS.md](../apps/api/demo/CREDITS.md).
