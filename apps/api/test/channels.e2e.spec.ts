import { createHmac } from 'node:crypto';
import { config } from '../src/config';
import { JobsService } from '../src/jobs/jobs.service';
import { ChannelsService } from '../src/meta/channels.service';
import { MetaApi, MetaError, whatsappTo, type MockMeta } from '../src/meta/meta-api';
import { PublishingService } from '../src/meta/publishing.service';
import { OutsideError } from '../src/common/outside';
import { startApp, type Harness, type Seller } from './harness';

const HOUR = 60 * 60_000;
const NUMBER = 'phone-1';

describe('Phase 3: Facebook and WhatsApp', () => {
  let h: Harness;
  let seller: Seller;
  let rival: Seller;
  let meta: MockMeta;
  let product: { id: string; slug: string };
  let ids = 0;

  const drain = () => h.app.get(JobsService).drain();
  const connectPage = async (who = seller, code = 'abc', pageIds = ['page-abc']) => {
    const { url } = (await h.as(who, 'post', '/channels/facebook/login').expect(200)).body;
    const state = new URL(url).searchParams.get('state')!;
    const { ticket } = (await h.as(who, 'post', '/channels/facebook/finish').send({ code, state }).expect(200)).body;
    return h.as(who, 'post', '/channels/facebook/pages').send({ ticket, pageIds });
  };
  const connectNumber = (who = seller, phoneNumberId = NUMBER) => h.as(who, 'post', '/channels/whatsapp').send({ code: 'x', phoneNumberId, businessId: 'waba-1' });
  const settings = (body: object) => h.as(seller, 'put', '/channels/whatsapp/settings').send(body).expect(200);
  const webhook = (body: object, secret = config().META_APP_SECRET) => {
    const text = JSON.stringify(body);
    return h.http().post('/v1/webhooks/meta').set('Content-Type', 'application/json').set('X-Hub-Signature-256', `sha256=${createHmac('sha256', secret).update(text).digest('hex')}`).send(text);
  };
  const event = (value: object, field = 'messages') => ({ object: 'whatsapp_business_account', entry: [{ id: 'waba-1', changes: [{ field, value: { metadata: { phone_number_id: NUMBER }, ...value } }] }] });
  const says = async (message: object, from = '8801811111111') => {
    const m = { from, id: `wamid.in${++ids}`, timestamp: String(Math.floor(Date.now() / 1000)), ...message };
    await webhook(event({ contacts: [{ wa_id: from, profile: { name: 'Nadia' } }], messages: [m] })).expect(200);
    await drain();
    return m.id;
  };
  const order = async (extra: object = {}) => {
    const body = h.orderFor(product.id, extra);
    const { number } = (await h.pub(seller, 'post', '/orders').send({ elapsedMs: 60_000, ...body }).expect(201)).body;
    await drain();
    return h.prisma.order.findFirstOrThrow({ where: { shopId: seller.shopId, number } });
  };
  const newPost = async () => (await h.as(seller, 'post', '/posts').send({ productId: product.id }).expect(201)).body;
  const post = async (id: string) => (await h.as(seller, 'get', `/posts/${id}`).expect(200)).body;

  beforeAll(async () => {
    h = await startApp();
    meta = h.app.get(MetaApi);
  });
  beforeEach(async () => {
    await drain();
    await h.reset();
    meta.posts.length = meta.sent.length = meta.templatesMade.length = 0;
    meta.failWith = null;
    seller = await h.newSeller('01711111111', 'rupkotha');
    rival = await h.newSeller('01722222222', 'rival-shop');
    await h.setPlan(seller, 'growth');
    product = await h.newProduct(seller);
  });
  afterAll(() => h.app.close());

  describe('Facebook Pages', () => {
    it('connects a Page once, to one shop, and never shows its token', async () => {
      const connected = await connectPage();
      expect(connected.status).toBe(201);
      expect(connected.body.pages).toEqual([{ id: expect.any(String), name: 'My Test Page', problem: null, settings: { comments: 'off', bot: false } }]);
      expect(JSON.stringify(connected.body)).not.toContain('token-1');
      expect((await h.prisma.channel.findFirstOrThrow()).credentials).not.toContain('token-1');
      // Again is fine: it renews the token.
      expect((await connectPage()).body.pages).toHaveLength(1);
      const theirs = await connectPage(rival);
      expect([theirs.status, theirs.body.error]).toEqual([409, 'connected_elsewhere']);
    });

    it("refuses a sign-in started in another shop, and another shop's ticket", async () => {
      const { url } = (await h.as(seller, 'post', '/channels/facebook/login').expect(200)).body;
      const state = new URL(url).searchParams.get('state')!;
      await h.as(rival, 'post', '/channels/facebook/finish').send({ code: 'abc', state }).expect(400);
      await h.as(seller, 'post', '/channels/facebook/finish').send({ code: 'abc', state: `${state}x` }).expect(400);
      const { ticket } = (await h.as(seller, 'post', '/channels/facebook/finish').send({ code: 'abc', state }).expect(200)).body;
      await h.as(rival, 'post', '/channels/facebook/pages').send({ ticket, pageIds: ['page-abc'] }).expect(400);
    });

    it('publishes a post with its pictures, once', async () => {
      const [page] = (await connectPage()).body.pages;
      const p = await newPost();
      await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id }).expect(200);
      await h.app.get(PublishingService).sweep();
      await drain();
      expect(meta.posts).toEqual([{ pageId: 'page-abc', message: p.caption, photos: 0 }]);
      expect(await post(p.id)).toMatchObject({ status: 'published', permalink: expect.stringContaining('facebook.com'), channel: { name: 'My Test Page' } });
      await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id }).expect(400);
      await h.as(seller, 'patch', `/posts/${p.id}`).send({ caption: 'x' }).expect(400);
    });

    it('waits for the chosen time, and can be called off', async () => {
      const [page] = (await connectPage()).body.pages;
      const p = await newPost();
      const at = new Date(Date.now() + 3 * HOUR).toISOString();
      await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id, at: new Date(Date.now() - HOUR).toISOString() }).expect(400);
      expect((await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id, at }).expect(200)).body).toMatchObject({ status: 'scheduled', scheduledAt: at });
      await drain();
      expect(meta.posts).toHaveLength(0);
      expect((await h.as(seller, 'delete', `/posts/${p.id}/publish`).expect(200)).body.status).toBe('draft');
      await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id, at }).expect(200);
      await h.prisma.post.update({ where: { id: p.id }, data: { scheduledAt: new Date(Date.now() - 60_000) } });
      await h.app.get(PublishingService).sweep();
      await drain();
      expect(meta.posts).toHaveLength(1);
    });

    it('says why a post failed, and looks on the Page before calling an unanswered one failed', async () => {
      const [page] = (await connectPage()).body.pages;
      const p = await newPost();
      const publish = async () => {
        await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id }).expect(200);
        await drain();
        return post(p.id);
      };
      meta.failWith = new MetaError('refused', 'This photo is too large.', 100, false);
      expect(await publish()).toMatchObject({ status: 'failed', problem: 'Facebook says: This photo is too large.' });
      meta.failWith = new OutsideError('unsure', 'no answer');
      expect((await publish()).problem).toContain('Look at your Page');
      // This time it did arrive, although the answer was lost.
      meta.posts.push({ pageId: 'page-abc', message: p.caption, photos: 0 });
      meta.failWith = new OutsideError('unsure', 'no answer');
      expect((await publish()).status).toBe('published');
    });

    it('asks to connect again when Facebook stops accepting the token', async () => {
      const [page] = (await connectPage()).body.pages;
      const p = await newPost();
      meta.failWith = new MetaError('auth', 'Session expired', 190, false);
      await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id }).expect(200);
      await drain();
      expect((await h.as(seller, 'get', '/channels').expect(200)).body.pages[0].problem).toContain('Connect it again');
      expect((await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id }).expect(400)).body.error).toBe('channel_problem');
      expect((await connectPage()).body.pages[0].problem).toBeNull();
    });

    it('credits orders to the post whose link was used', async () => {
      const p = await newPost();
      await order({ ref: p.link.split('ref=')[1] });
      const other = await order({ phone: '01899999999', ref: 'nonsense' });
      expect(await post(p.id)).toMatchObject({ orders: 1, sales: 156000 });
      expect((await h.as(seller, 'get', `/orders/${other.id}`).expect(200)).body.post).toBeNull();
    });

    it('is not part of Basic', async () => {
      await h.setPlan(rival, 'basic');
      expect((await h.as(rival, 'post', '/channels/facebook/login').expect(403)).body.error).toBe('plan_limit');
      expect((await connectNumber(rival).expect(403)).body.error).toBe('plan_limit');
    });

    it('forgets a person when Meta asks', async () => {
      const [page] = (await connectPage()).body.pages;
      const p = await newPost();
      await h.as(seller, 'post', `/posts/${p.id}/publish`).send({ channelId: page.id, at: new Date(Date.now() + HOUR).toISOString() }).expect(200);
      const talk = { shopId: seller.shopId, kind: 'messenger', contact: 'person-1', name: 'Nadia', messages: { create: { shopId: seller.shopId, channelId: page.id, outbound: false, status: 'received' as const, body: 'Hi' } } };
      await h.prisma.conversation.create({ data: talk });
      const payload = Buffer.from(JSON.stringify({ user_id: 'user-abc' })).toString('base64url');
      const sign = (secret: string) => createHmac('sha256', secret).update(payload).digest('base64url');
      await h.http().post('/v1/webhooks/meta/data-deletion').type('form').send({ signed_request: `${sign('wrong')}.${payload}` }).expect(400);
      const { body } = await h.http().post('/v1/webhooks/meta/data-deletion').type('form').send({ signed_request: `${sign(config().META_APP_SECRET)}.${payload}` }).expect(200);
      expect(body.url).toContain(body.confirmation_code);
      expect(await h.prisma.channel.count()).toBe(0);
      expect(await h.prisma.message.count()).toBe(0);
      expect(await post(p.id)).toMatchObject({ status: 'draft', problem: expect.stringContaining('disconnected') });
    });
  });

  describe('WhatsApp', () => {
    beforeEach(async () => {
      await connectNumber().expect(201);
    });

    it('writes to numbers from abroad as they are', () => {
      expect([whatsappTo('01711111111'), whatsappTo('971501234567')]).toEqual(['8801711111111', '971501234567']);
    });

    it('sends its message texts for approval, in both languages', async () => {
      const { whatsapp } = (await h.as(seller, 'get', '/channels').expect(200)).body;
      expect(whatsapp).toMatchObject({ phone: '+880 1700-000000', settings: { ask: 'risky', shipped: true } });
      expect(whatsapp.templates).toHaveLength(8);
      // Meta refuses a text that starts or ends with a filled-in value.
      for (const t of meta.templatesMade) expect(t.body).not.toMatch(/^\{\{|\}\}$/);
      expect((await connectNumber(rival).expect(409)).body.error).toBe('connected_elsewhere');
      expect((await connectNumber(seller, 'phone-2').expect(409)).body.error).toBe('has_number');
    });

    it('asks a buyer to confirm, and the button confirms the order', async () => {
      await settings({ ask: 'all', confirmed: true });
      const o = await order();
      expect(meta.sent).toHaveLength(1);
      expect(meta.sent[0]).toMatchObject({ to: '01811111111', template: { values: ['Nadia Islam', 'rupkotha', `#${o.number}`, 'Red Saree', '৳1,560'] } });
      const confirm = meta.sent[0]!.template!.payloads![0]!;

      // Someone else's phone can't answer for this buyer.
      await says({ type: 'button', button: { payload: confirm, text: 'Confirm order' } }, '8801999999999');
      expect((await h.prisma.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe('new');

      await says({ type: 'button', button: { payload: confirm, text: 'Confirm order' } });
      const after = (await h.as(seller, 'get', `/orders/${o.id}`).expect(200)).body;
      expect(after).toMatchObject({ status: 'confirmed', phoneVerified: true });
      expect(after.events.at(-1).note).toBe('The buyer confirmed on WhatsApp.');
      // One thank-you, not a second "confirmed" message.
      expect(meta.sent.slice(1)).toEqual([{ to: '01811111111', text: `Thank you. Your order #${o.number} is confirmed.` }]);
      await says({ type: 'button', button: { payload: confirm.replace('confirm', 'cancel'), text: 'Cancel order' } });
      expect(meta.sent.at(-1)!.text).toContain('already moved on');
      expect((await h.prisma.order.findUniqueOrThrow({ where: { id: o.id } })).status).toBe('confirmed');
    });

    it('tells buyers only what the seller chose, and never twice', async () => {
      await settings({ ask: 'off', confirmed: false, shipped: true, delivered: false });
      const o = await order();
      await h.advance(seller, o.id, 'confirmed', 'packed', 'shipped');
      await drain();
      expect(meta.sent.map((m) => m.template!.name)).toEqual(['sellora_order_shipped_v1']);
      await h.advance(seller, o.id, 'delivered');
      await h.app.get(JobsService).run('messages.sweep');
      await drain();
      expect(meta.sent).toHaveLength(1);
      const { messages } = (await h.as(seller, 'get', `/orders/${o.id}/messages`).expect(200)).body;
      expect(messages).toMatchObject([{ outbound: true, automatic: true, status: 'sent' }]);
    });

    it('follows delivery and never goes backwards', async () => {
      await settings({ ask: 'all' });
      const o = await order();
      const { externalId } = await h.prisma.message.findFirstOrThrow({ where: { orderId: o.id } });
      const status = async (s: string, errors?: object[]) => {
        await webhook(event({ statuses: [{ id: externalId, status: s, errors }] })).expect(200);
        await drain();
        return (await h.as(seller, 'get', `/orders/${o.id}/messages`)).body.messages[0];
      };
      expect((await status('read')).status).toBe('read');
      expect((await status('delivered')).status).toBe('read');
      expect(await status('failed', [{ code: 131026 }])).toMatchObject({ status: 'failed', error: "This number isn't on WhatsApp." });
    });

    it('tries again when WhatsApp is busy, and does not when it is unclear', async () => {
      await settings({ ask: 'all' });
      meta.failWith = new MetaError('refused', 'Rate limit', 130429, true);
      await order();
      expect(meta.sent).toHaveLength(1);
      meta.failWith = new OutsideError('unsure', 'timeout');
      const o = await order({ phone: '01899999999' });
      expect(meta.sent).toHaveLength(1);
      expect((await h.prisma.message.findFirstOrThrow({ where: { orderId: o.id } })).error).toContain('may not have arrived');
    });

    it('lets the seller ask by hand, once an hour', async () => {
      await settings({ ask: 'off' });
      const o = await order();
      await h.as(seller, 'post', `/orders/${o.id}/messages/ask`).expect(200);
      await drain();
      expect(meta.sent[0]!.template!.name).toBe('sellora_order_ask_v1');
      expect((await h.as(seller, 'post', `/orders/${o.id}/messages/ask`).expect(409)).body.error).toBe('asked');
      await h.prisma.messageTemplate.updateMany({ data: { status: 'pending' } });
      const later = await order({ phone: '01899999999' });
      expect((await h.as(seller, 'post', `/orders/${later.id}/messages/ask`).expect(400)).body.error).toBe('not_approved');
    });

    it('keeps an inbox: unread count, orders beside the chat, and replies for 24 hours', async () => {
      const o = await order();
      const id = await says({ type: 'text', text: { body: 'Is it red?' } });
      await says({ type: 'image', image: { id: 'media-1', mime_type: 'image/jpeg' } });
      // The same event again changes nothing.
      await webhook(event({ messages: [{ from: '8801811111111', id, timestamp: '1', type: 'text', text: { body: 'Is it red?' } }] })).expect(200);
      await drain();
      expect((await h.as(seller, 'get', '/inbox/unread').expect(200)).body.unread).toBe(1);
      const { conversations } = (await h.as(seller, 'get', '/inbox').expect(200)).body;
      expect(conversations).toMatchObject([{ contact: '01811111111', unread: 2, canReply: true, last: { type: 'image', file: true } }]);
      const [c] = conversations;
      const thread = (await h.as(seller, 'get', `/inbox/${c.id}`).expect(200)).body;
      expect(thread.messages).toHaveLength(2);
      expect(thread.orders[0].id).toBe(o.id);
      const file = await h.as(seller, 'get', `/inbox/files/${thread.messages[1].id}`).expect(200);
      expect(file.headers['content-security-policy']).toContain('sandbox');

      await h.as(seller, 'post', `/inbox/${c.id}/read`).expect(200);
      expect((await h.as(seller, 'get', '/inbox/unread')).body.unread).toBe(0);
      await h.as(seller, 'post', `/inbox/${c.id}/messages`).send({ text: 'Yes, deep red.' }).expect(201);
      await drain();
      expect(meta.sent.at(-1)).toEqual({ to: '01811111111', text: 'Yes, deep red.' });
      await h.prisma.conversation.update({ where: { id: c.id }, data: { lastInboundAt: new Date(Date.now() - 25 * HOUR) } });
      expect((await h.as(seller, 'post', `/inbox/${c.id}/messages`).send({ text: 'Hi' }).expect(400)).body.error).toBe('window_closed');
    });

    it('on Starter, tells buyers who write where to call, once a day', async () => {
      await h.setPlan(seller, 'starter');
      await h.prisma.shop.update({ where: { id: seller.shopId }, data: { contactPhone: '01711111111' } });
      await says({ type: 'text', text: { body: 'Hello' } });
      await says({ type: 'text', text: { body: 'Anyone?' } });
      expect(meta.sent).toEqual([{ to: '01811111111', text: 'This number only sends order updates. To talk to us, call 01711111111.' }]);
      expect((await h.as(seller, 'get', '/inbox').expect(200)).body).toMatchObject({ inPlan: false, conversations: [] });
      const c = await h.prisma.conversation.findFirstOrThrow();
      await h.as(seller, 'get', `/inbox/${c.id}`).expect(403);
    });

    it('refuses events that Meta did not sign, and keeps the ones it did', async () => {
      await webhook(event({ messages: [] }), 'someone-else').expect(403);
      await h.http().post('/v1/webhooks/meta').send(event({})).expect(403);
      expect(await h.prisma.webhookEvent.count()).toBe(0);
      const template = await h.prisma.messageTemplate.findFirstOrThrow();
      await webhook(event({ event: 'REJECTED', message_template_id: template.externalId, reason: 'INVALID_FORMAT' }, 'message_template_status_update')).expect(200);
      await drain();
      expect(await h.prisma.messageTemplate.findUniqueOrThrow({ where: { id: template.id } })).toMatchObject({ status: 'rejected', reason: 'INVALID_FORMAT' });
      expect((await h.prisma.webhookEvent.findFirstOrThrow()).processedAt).not.toBeNull();
    });

    it('checks each connection once a day', async () => {
      await h.prisma.channel.updateMany({ data: { checkedAt: new Date(Date.now() - 25 * HOUR) } });
      meta.failWith = new MetaError('auth', 'gone', 190, false);
      await h.app.get(ChannelsService).checkOld();
      expect((await h.as(seller, 'get', '/channels')).body.whatsapp.problem).toContain('Connect it again');
    });

    it('stays private', async () => {
      const o = await order();
      await says({ type: 'text', text: { body: 'Hello' } });
      const c = await h.prisma.conversation.findFirstOrThrow({ where: { shopId: seller.shopId } });
      const { whatsapp } = (await h.as(seller, 'get', '/channels')).body;
      await h.expectPrivate(seller, rival, [
        ['get', '/channels'],
        ['delete', `/channels/${whatsapp.id}`],
        ['get', '/inbox'],
        ['get', `/inbox/${c.id}`],
        ['post', `/inbox/${c.id}/messages`, { text: 'x' }],
        ['get', `/orders/${o.id}/messages`],
      ]);
      await h.setPlan(rival, 'growth');
      await h.as(rival, 'get', `/inbox/${c.id}`).expect(404);
      await h.as(rival, 'post', `/inbox/${c.id}/messages`).send({ text: 'x' }).expect(404);
      await h.as(rival, 'delete', `/channels/${whatsapp.id}`).expect(404);
      expect((await h.as(rival, 'get', `/orders/${o.id}/messages`).expect(200)).body.messages).toEqual([]);
    });
  });
});
