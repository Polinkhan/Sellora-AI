# Phase 5: Pro marketing suite

What the Pro plan adds. Screens: Reports, Posts, Campaigns, Inbox and Channels in the console.

## Reports

- [x] Sales, orders, visitors and orders per 100 visitors for 7, 30 or 90 days, each next to the period before
- [x] From visit to order, where visitors come from, best products, best posts, returns by district, busiest hours, new and returning buyers
- [x] Every chart can be read as a table and with the keyboard

How visits are counted: the shop page tells the API once per page view. The browser remembers only today's date, its source and which post links it opened today. The server gets no name, number or id and stores one row per shop, day, product and source, so there is nothing personal to delete. Counting runs for every plan, so a seller who moves to Pro sees the weeks before. Rows older than 400 days are deleted.

Limits: someone who blocks storage or scripts isn't counted, and a program that hides as a browser is. Treat the numbers as a guide, not as proof.
