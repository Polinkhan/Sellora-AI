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
