import * as shared from '@sellora/shared';
import { createHmac, randomUUID } from 'node:crypto';
import { config } from '../src/config';
import { JobsService } from '../src/jobs/jobs.service';
import { MetaApi, MetaError, type MockMeta } from '../src/meta/meta-api';
import { startApp, type Harness, type Seller } from './harness';

// The hours are real, so the tests would pass by day and fail by night.
jest.mock('@sellora/shared', () => ({ ...jest.requireActual('@sellora/shared'), inCampaignHours: jest.fn() }));
const daytime = jest.mocked(shared.inCampaignHours);

const NUMBER = 'phone-1';
const [NADIA, RAFI, TANIA] = ['01811111111', '01822222222', '01833333333'];

describe('Phase 5: WhatsApp campaigns', () => {
  let h: Harness;
  let seller: Seller;
  let meta: MockMeta;
  let product: { id: string; slug: string };
  let ids = 0;

  const jobs = () => h.app.get(JobsService);
  const settle = async () => {
    await jobs().drain();
    await jobs().run('campaigns.sweep');
    await jobs().drain();
  };
  const connect = (who = seller) => h.as(who, 'post', '/channels/whatsapp').send({ code: 'x', phoneNumberId: NUMBER, businessId: 'waba-1' });
  const buy = async (phone: string, extra: object = { offers: true }) => {
    await h.pub(seller, 'post', '/orders').send({ elapsedMs: 60_000, ...h.orderFor(product.id, { phone }), ...extra }).expect(201);
    await jobs().drain();
  };
  const says = async (message: object, phone = NADIA) => {
    const text = JSON.stringify({ object: 'whatsapp_business_account', entry: [{ id: 'waba-1', changes: [{ field: 'messages', value: { metadata: { phone_number_id: NUMBER }, ...message, ...('messages' in message ? { messages: (message.messages as object[]).map((m) => ({ from: `88${phone}`, id: `wamid.in${++ids}`, timestamp: String(Math.floor(Date.now() / 1000)), ...m })) } : {}) } }] }] });
    await h.http().post('/v1/webhooks/meta').set('Content-Type', 'application/json').set('X-Hub-Signature-256', `sha256=${createHmac('sha256', config().META_APP_SECRET).update(text).digest('hex')}`).send(text).expect(200);
    await jobs().drain();
  };
  const offer = (extra: object = {}) => h.as(seller, 'post', '/campaigns').send({ requestId: randomUUID(), kind: 'offer', text: '20% off all sarees', audience: { who: 'all' }, ...extra });
  const overview = async () => (await h.as(seller, 'get', '/campaigns').expect(200)).body as shared.Campaigns;
  const count = async (query: string) => (await h.as(seller, 'get', `/campaigns/audience?${query}`).expect(200)).body.count;
  const offersSent = () => meta.sent.filter((s) => s.template?.name.includes('campaign'));

  beforeAll(async () => {
    h = await startApp();
    meta = h.app.get(MetaApi);
  });
  beforeEach(async () => {
    await jobs().drain();
    await h.reset();
    daytime.mockReturnValue(true);
    meta.sent.length = meta.templatesMade.length = 0;
    meta.failWith = null;
    seller = await h.newSeller('01711111111', 'rupkotha');
    await h.setPlan(seller, 'pro');
    product = await h.newProduct(seller);
    await connect().expect(201);
    await h.as(seller, 'put', '/channels/whatsapp/settings').send({ ask: 'off', shipped: false }).expect(200);
  });
  afterAll(() => h.app.close());

  it('sends an offer only to buyers who asked for offers', async () => {
    await buy(NADIA);
    await buy(RAFI, {});
    await buy(TANIA);
    await h.as(seller, 'post', '/checks/blocklist').send({ kind: 'phone', value: TANIA }).expect(201);
    expect(await count('who=all')).toBe(1);
    await offer().expect(201);
    await settle();
    expect(offersSent()).toHaveLength(1);
    expect(offersSent()[0]).toMatchObject({ to: NADIA, template: { name: 'sellora_campaign_offer_v1', payloads: ['stop-offers'] } });
    const [c] = (await overview()).campaigns;
    expect(c).toMatchObject({ status: 'done', recipients: 1, sent: 1, orders: 0 });
    // Nothing in the inbox until the buyer answers.
    expect((await h.as(seller, 'get', '/inbox').expect(200)).body.conversations).toEqual([]);
    // A week's rest.
    expect(await count('who=all')).toBe(0);
    expect((await offer()).body.error).toBe('nobody');
  });

  it('counts visits and orders that come through its link', async () => {
    await buy(NADIA);
    await offer({ kind: 'new', productId: product.id, text: '' }).expect(201);
    await settle();
    const link = offersSent()[0]!.template!.values[3]!;
    expect(link).toContain(`/p/${product.slug}?utm_source=whatsapp&ref=`);
    const ref = link.split('ref=')[1]!;
    await h.pub(seller, 'post', '/visits').set('User-Agent', 'Mozilla/5.0').send({ slug: product.slug, source: 'whatsapp', ref, first: true }).expect(204);
    await buy(NADIA, { ref });
    expect((await overview()).campaigns[0]).toMatchObject({ visits: 1, orders: 1, sales: 156000 });
  });

  it('stops for good when the buyer says so, by word, button or at Meta', async () => {
    await buy(NADIA);
    await buy(RAFI);
    await buy(TANIA);
    await offer().expect(201);
    await settle();
    await says({ messages: [{ type: 'text', text: { body: 'বন্ধ' } }] }, NADIA);
    expect(meta.sent.at(-1)!.text).toContain('no more offers');
    await says({ messages: [{ type: 'button', button: { payload: 'stop-offers', text: 'Stop offers' } }] }, RAFI);
    const theirs = await h.prisma.message.findFirstOrThrow({ where: { campaignId: { not: null }, conversation: { contact: TANIA } } });
    await says({ statuses: [{ id: theirs.externalId, status: 'failed', errors: [{ code: 131050 }] }] }, TANIA);
    const o = await overview();
    expect([o.wanting, o.campaigns[0]!.stops, o.campaigns[0]!.failed]).toEqual([0, 3, 1]);
    const { id } = await h.prisma.customer.findFirstOrThrow({ where: { phone: NADIA } });
    expect((await h.as(seller, 'get', `/customers/${id}`).expect(200)).body.offers).toBe('stopped');
    // Ordering again without the tick changes nothing, with it they are back.
    await buy(NADIA, {});
    expect((await overview()).wanting).toBe(0);
    await buy(NADIA);
    expect((await overview()).wanting).toBe(1);
    await h.as(seller, 'post', `/customers/${id}/offers/stop`).expect(200);
    expect((await overview()).wanting).toBe(0);
  });

  it('picks buyers by product and by how long they were away', async () => {
    const other = await h.newProduct(seller, { name: 'Clay Mug' });
    await buy(NADIA);
    await buy(RAFI);
    await h.prisma.order.updateMany({ where: { phone: RAFI }, data: { createdAt: new Date(Date.now() - 70 * 86_400_000) } });
    expect(await count(`who=product&boughtId=${product.id}`)).toBe(2);
    expect(await count(`who=product&boughtId=${other.id}`)).toBe(0);
    expect([await count('who=quiet&days=60'), await count('who=quiet&days=90')]).toEqual([1, 0]);
    // An order that never went through isn't a customer.
    await h.prisma.order.updateMany({ data: { status: 'cancelled' } });
    expect(await count('who=all')).toBe(0);
  });

  it('waits for the day and for the chosen time, and can be called off', async () => {
    await buy(NADIA);
    const at = new Date(Date.now() + 5 * 3_600_000).toISOString();
    const { body } = await offer({ at }).expect(201);
    await settle();
    expect(offersSent()).toHaveLength(0);
    await h.as(seller, 'post', `/campaigns/${body.campaigns[0].id}/cancel`).expect(200);
    await h.as(seller, 'post', `/campaigns/${body.campaigns[0].id}/cancel`).expect(409);
    daytime.mockReturnValue(false);
    expect((await offer({ at })).body.error).toBe('bad_time');
    await offer().expect(201);
    await settle();
    expect(offersSent()).toHaveLength(0);
    daytime.mockReturnValue(true);
    await settle();
    expect(offersSent()).toHaveLength(1);
  });

  it('does not send what is still waiting when it is cancelled or the buyer stops', async () => {
    await buy(NADIA);
    await buy(RAFI);
    const { body } = await offer().expect(201);
    await jobs().run('campaigns.sweep');
    await h.prisma.customer.updateMany({ where: { phone: NADIA }, data: { offersStoppedAt: new Date() } });
    await jobs().drain();
    expect(offersSent().map((s) => s.to)).toEqual([RAFI]);
    expect(await h.prisma.message.count({ where: { campaignId: body.campaigns[0].id, status: 'queued' } })).toBe(0);
  });

  it('creates one campaign from a double tap, and refuses bad ones', async () => {
    await buy(NADIA);
    const requestId = randomUUID();
    await offer({ requestId }).expect(201);
    expect((await offer({ requestId }).expect(201)).body.campaigns).toHaveLength(1);
    expect((await offer({ text: '100% guaranteed results' })).body.error).toBe('not_allowed');
    await offer({ text: '' }).expect(400);
    await h.setPlan(seller, 'growth');
    expect((await offer()).status).toBe(403);
    expect((await h.pub(seller, 'get', '')).body.asksOffers).toBe(false);
  });

  it('stops with a reason when the number is gone, and notes what Meta held back', async () => {
    await buy(NADIA);
    meta.failWith = new MetaError('refused', 'limit', 131049, false);
    await offer().expect(201);
    await settle();
    expect((await overview()).campaigns[0]).toMatchObject({ status: 'done', sent: 0, failed: 1 });
    // Meta wants a day's pause for that buyer.
    expect(await count('who=all')).toBe(0);
    meta.failWith = null;
    await buy(RAFI);
    await offer({ at: new Date(Date.now() + 3_600_000).toISOString() }).expect(201);
    await h.prisma.channel.deleteMany();
    await h.prisma.campaign.updateMany({ where: { status: 'scheduled' }, data: { sendAt: new Date(Date.now() - 1000) } });
    await settle();
    expect((await overview()).campaigns[0]).toMatchObject({ status: 'stopped', problem: 'Your WhatsApp number was disconnected.' });
  });

  it('asks Meta for the texts once a shop moves to Pro, and stays private', async () => {
    await h.prisma.channel.deleteMany();
    await h.setPlan(seller, 'growth');
    await connect().expect(201);
    expect(meta.templatesMade.filter((t) => t.category === 'marketing').length).toBe(6);
    meta.templatesMade.length = 0;
    await h.setPlan(seller, 'pro');
    expect((await overview()).approved).toEqual([]);
    await jobs().drain();
    expect(meta.templatesMade.map((t) => t.category)).toEqual(Array(6).fill('marketing'));
    expect((await overview()).approved).toEqual(['new', 'offer', 'back']);
    await buy(NADIA);
    const { body } = await offer().expect(201);
    const customer = await h.prisma.customer.findFirstOrThrow();
    const rival = await h.newSeller('01722222222', 'rival');
    await h.expectPrivate(seller, rival, [['get', '/campaigns'], ['get', '/campaigns/audience?who=all'], ['post', '/campaigns', {}], ['post', `/campaigns/${body.campaigns[0].id}/cancel`], ['post', `/customers/${customer.id}/offers/stop`]]);
    await h.as(rival, 'post', `/campaigns/${body.campaigns[0].id}/cancel`).expect(404);
  });
});
