# Phase 3: Facebook and WhatsApp

Goal: sellers publish from the app and buyers hear about their orders on WhatsApp. Scope comes from the [masterplan](MASTERPLAN.md), sections 6 and 7.

**Gate:** Meta App Review passed and the WhatsApp message texts approved. Both need the Meta account below, so the gate is still open.

## Built

- [x] Connect Facebook Pages, publish now or at a chosen time, call it off again
- [x] A post that fails says why. A post without a clear answer is looked up on the Page first, so nothing is posted twice
- [x] Orders are credited to the post whose link the buyer opened, for 7 days
- [x] Connect a WhatsApp number through Meta's own sign-up window
- [x] Order messages in Bangla and English: ask to confirm (two buttons), confirmed, on its way, delivered. The seller picks which, and sees what Meta would charge first
- [x] The buyer's tap confirms or cancels the order and marks the phone as confirmed
- [x] Shared inbox (Growth and up) with the buyer's orders beside the chat. Starter shops answer once a day with the shop's phone number
- [x] WhatsApp button on the storefront for any number, on every plan
- [x] Boost guide with a spending calculator
- [x] Daily check of every connection, and Meta's callbacks for removed access and data deletion

## How messages go out

`order_events` is the list of what buyers still have to be told. After each change a job reads the new events, writes a row in `messages` when the seller chose that message, and sends it. A sweep each minute finds anything lost. Events older than 6 hours are dropped: late news would only confuse.

A message without a clear answer from WhatsApp is not sent again, because it may have arrived. It shows as "may not have arrived". Only "too many messages" is tried again.

`POST /v1/webhooks/meta` checks Meta's signature on the exact bytes, stores the event and answers at once. A job handles it. Events can come twice or out of order; Meta's own message ids make that harmless.

## Turning on the real Meta

| Variable | Meaning |
| --- | --- |
| `META_PROVIDER` | `mock` (default): a pretend Facebook and WhatsApp for development. `live`: the real one. `off`: "opens soon". Production refuses `mock` |
| `META_APP_ID`, `META_APP_SECRET` | From the app at developers.facebook.com |
| `META_WHATSAPP_CONFIG_ID` | The WhatsApp Embedded Signup configuration under Facebook Login for Business |
| `META_VERIFY_TOKEN` | Any random text, the same in Meta's webhook settings |
| `META_GRAPH_VERSION` | `v27.0`. Meta retires a version after about two years |

In the Meta app:

1. Verify the business, and become a Tech Provider for WhatsApp.
2. Login redirect: `https://<console>/connect/facebook`. Allowed domain for the JavaScript SDK: the console's.
3. Webhook: `https://<api>/v1/webhooks/meta`, for `whatsapp_business_account`: `messages` and `message_template_status_update`.
4. Deauthorize: `https://<api>/v1/webhooks/meta/deauthorize`. Data deletion: `https://<api>/v1/webhooks/meta/data-deletion`.
5. App Review for `pages_show_list`, `pages_read_engagement`, `pages_manage_posts`, `whatsapp_business_management`, `whatsapp_business_messaging`.

Changing a message text in `packages/shared/src/messaging.ts` needs a higher `VERSION` there, so shops get the new text approved.

## Not checked yet

- No call to the real Meta has been made. The mock follows the documentation; the first connected test Page and number are the real test
- Prices in `WHATSAPP_RATES` come from partner price lists of October 2026. Meta changes them each quarter
