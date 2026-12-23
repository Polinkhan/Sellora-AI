# Phase 5: Pro marketing suite

What the Pro plan adds. Screens: Reports, Posts, Campaigns, Inbox and Channels in the console.

## Reports

- [x] Sales, orders, visitors and orders per 100 visitors for 7, 30 or 90 days, each next to the period before
- [x] From visit to order, where visitors come from, best products, best posts, returns by district, busiest hours, new and returning buyers
- [x] Every chart can be read as a table and with the keyboard

How visits are counted: the shop page tells the API once per page view. The browser remembers only today's date, its source and which post links it opened today. The server gets no name, number or id and stores one row per shop, day, product and source, so there is nothing personal to delete. Counting runs for every plan, so a seller who moves to Pro sees the weeks before. Rows older than 400 days are deleted.

Limits: someone who blocks storage or scripts isn't counted, and a program that hides as a browser is. Treat the numbers as a guide, not as proof.

## Comments and Messenger

- [x] Questions about price, delivery, stock and ordering under a post get an answer with the post's link: under the comment, in Messenger, or both. In Bangla, English and Bangla in English letters. Free
- [x] Complaints and other questions wait under Inbox, Comments. Praise doesn't
- [x] Messenger answers by AI from the shop's products and details, with order links, for one credit each. Orders through those links count as Messenger orders
- [x] The bot hands over when it isn't sure, when asked for a person, for photos, after 20 answers a day to one person, and when credits run out. The buyer is told once, and the conversation is marked "Needs you"
- [x] Staff can take over by writing, here or in Facebook's own inbox. The bot then stays quiet for 12 hours, or until someone switches it on again

### Rules worth knowing

- Comments are answered by fixed rules in `packages/shared/src/replies.ts`, not by AI: free, instant and always the same. Add words there when buyers ask in ways it misses.
- Only posts published from here get answers, because each is about one product. At most three answers to one person under one post.
- An AI answer goes out only when every amount in it is a price or delivery charge of the shop, it holds no link of its own and none of the banned claims. Otherwise a person answers and the credit comes back.
- The AI sees what buyers can see: products, prices and shop details. It gets no orders and no other buyers' data, so a clever message can't get those out.
- Meta wants people to know they talk to a program. The first answer says so, and again after a day's pause or after a person wrote.
- Comments are deleted after 90 days, when their writer deletes them, and when the Page is disconnected.
- Platform admin has a switch, "Automatic replies", for all shops at once.

### At Meta

App Review also has to cover `pages_manage_metadata`, `pages_read_user_content`, `pages_manage_engagement` and `pages_messaging`. In the webhook settings add the object `page` with `feed`, `messages`, `messaging_postbacks` and `message_echoes`. Pro sellers who connected a Page before moving to Pro are asked to connect it again, because Facebook has to ask them for these permissions.

## WhatsApp campaigns

- [x] The order form of Pro shops with a WhatsApp number asks buyers whether they want offers. The box is empty at first, and only buyers can tick it
- [x] Three messages, in Bangla and English: a new product, an offer, and "we miss you" for buyers who were away
- [x] Sent to everyone who wants offers, to buyers without an order for 30, 60 or 90 days, or to buyers of one product
- [x] The seller sees the message, the number of buyers and Meta's price before sending, and arrivals, reads, visits, orders, sales and stops afterwards
- [x] Send now or at a chosen time, and cancel

### Rules worth knowing

- Every message says how to stop. "STOP" or "বন্ধ", the button under the message, a stop at Meta (error 131050) and the button on the customer's page all end it at once, also for messages still waiting. Order news keeps coming.
- One buyer gets at most one campaign in 7 days, and none for a day after Meta held one back (131049).
- Messages go out between 9:00 and 21:00 in Dhaka. A campaign started at night begins in the morning.
- Buyers on the blocklist, and those whose orders were all cancelled, are left out. A campaign reaches at most 5,000 buyers.
- Sellers pay Meta directly, about $0.084 for each message that arrives. Prices are in `WHATSAPP_RATES`.
- The texts are templates that Meta approves for each shop. After changing one in `packages/shared/src/campaigns.ts`, raise `VERSION` there.
- Buyers who only got a campaign don't show in the inbox until they answer.

## Content calendar and retargeting help

- [x] The AI plans 1, 2 or 4 weeks with 3, 5 or 7 posts each: product, idea, caption, picture and time. 5 credits for each post
- [x] Everything starts as a draft. The seller reads it, changes it, and schedules one post or the whole month on a Page
- [x] A month view with what is planned, scheduled and published, and Bangladesh's special days
- [x] Posts go out at the hour the shop gets most orders, and at 20:00 until there are 30 orders to learn from
- [x] A guide for ads to people who visited but didn't order, next to the boost guide

### Rules worth knowing

- Our own code picks the days, so posts are always spread out. The AI picks the product and the idea. A day it forgets gets a product it used elsewhere.
- No post is planned for 21 February, a day of mourning, and none is charged for it.
- Captions are written five at a time. The masterplan meant to use the Batches API at half the price, but sellers wait for the result, so the calls are normal ones.
- "Schedule all" leaves posts with a warning as drafts.
- Eid, Ramadan and Puja dates are in `MOVING` in `packages/shared/src/calendar.ts`. 2027 follows the government's list and 2028 is an estimate. **Add a new year every November.**
