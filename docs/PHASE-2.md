# Phase 2: AI pages and copy

Goal: a photo and a few words become a page and a Facebook post a seller is happy to share. Scope comes from the [masterplan](MASTERPLAN.md), AI pipeline and What a credit buys.

**Gate:** pilot sellers publish AI pages with only small edits. Check it with the evaluation below, then with real sellers.

## Built

- [x] AI page writer for the home page and product pages. It writes the same `PageSpec` the editor uses, so everything stays editable, and the seller publishes it
- [x] Rewrite one section, write or improve a description
- [x] Post maker: three pictures at 1080×1350 and captions in three styles, in Bangla, English or both
- [x] Change a post picture's words, design or photo for free
- [x] Share Kit: save pictures, copy caption, copy order link, or the phone's own share sheet
- [x] Posts by hand on every plan
- [x] Photo tools: plain white background and four scenes; a note when a photo is small, dark or blurred
- [x] Credits: taken before the work, given back when it fails, earliest to expire used first, history in Settings
- [x] Safety: products Facebook forbids are refused, and claims, amounts and invented facts are pointed out to the seller
- [x] Spending stops per shop and per day, and every AI call logged with its cost (`ai_calls`)

## How a job runs

`POST /v1/shops/:id/ai/jobs` checks the plan, the spending stops and the credits, then queues the job. The worker does the fixed steps: read the product (kept on the product until it changes), write, draw, check. A failed job is tried three times, then the credits go back. A job lost by a crash is found within a few minutes.

The console asks for progress every 1.5 seconds. The masterplan said server-sent events; polling was chosen because mobile connections drop, and the worker is a separate process from the API.

The AI's page never replaces the draft by itself. The editor puts it on screen as one step, so Undo brings the old page back. If the seller leaves meanwhile, the editor offers it on return.

## Turning on the real AI

| Variable | Meaning |
| --- | --- |
| `AI_PROVIDER` | `sample` (default): made-up answers for development. `claude`: the real AI. `off`: hidden. Production refuses to start with `sample` |
| `ANTHROPIC_API_KEY` | From platform.claude.com. The model, Claude Opus 5.6, needs an organisation with 30-day data retention |
| `IMAGE_PROVIDER` | `local` (default): free, works on plain backgrounds, soft studio backdrops. `photoroom`: any background and generated scenes, needs `PHOTOROOM_API_KEY` |
| `AI_SHOP_MONTHLY_USD`, `AI_DAILY_USD` | Spending stops. New jobs are refused above them and the log says `ALERT` |

## Checking quality

`pnpm --filter @sellora/api eval` writes a page and a post for 50 typical products with the real AI, checks each one (prices, claims, Bangla, links) and saves the texts to `.data/eval` to read. It is billed; `eval 5` runs the first five. Run it after changing a prompt or a model, and have a native Bangla writer read the texts.

## Not checked yet

- No real Claude or Photoroom call has been made: both need an account. The first run of the evaluation is the real test of the prompts
- Whether the credit prices cover the cost. Compare `ai_calls.costMicros` with the table in the masterplan after the first pilot week
