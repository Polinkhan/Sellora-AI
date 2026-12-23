import { PLAN_FEATURES } from '@sellora/shared';
import { BillingService } from '../src/billing/billing.service';
import { PayProvider, type MockPay } from '../src/billing/payments';
import { startApp, type Harness, type Seller } from './harness';

const DAY = 24 * 60 * 60_000;
const days = (n: number) => new Date(Date.now() + n * DAY);

describe('Phase 4: plans and payments', () => {
  let h: Harness;
  let seller: Seller;
  let rival: Seller;
  let pay: MockPay;
  let billing: BillingService;

  const overview = async (who = seller) => (await h.as(who, 'get', '/billing').expect(200)).body;
  const open = async (body: object, who = seller) => (await h.as(who, 'post', '/billing/checkout').send(body).expect(201)).body.id as string;
  const paid = async (id: string, change: object = {}) => {
    const { amount } = await h.prisma.payment.findUniqueOrThrow({ where: { id } });
    pay.answers.set(id, { state: 'paid', amount, method: 'bKash', reference: `ref-${id}`, risky: false, ...change });
    return h.http().post('/v1/billing/ipn').type('form').send({ tran_id: id, status: 'VALID' }).expect(200);
  };
  const buy = async (plan: string, cycle = 'monthly', who = seller) => paid(await open({ kind: 'subscription', plan, cycle }, who));
  const sub = (who = seller) => h.prisma.subscription.findUniqueOrThrow({ where: { shopId: who.shopId } });
  const set = (data: object, who = seller) => h.prisma.subscription.update({ where: { shopId: who.shopId }, data });
  const credits = async (who = seller) => (await h.as(who, 'get', '/ai').expect(200)).body.balance as number;

  beforeAll(async () => {
    h = await startApp();
    pay = h.app.get(PayProvider);
    billing = h.app.get(BillingService);
  });
  beforeEach(async () => {
    await h.reset();
    seller = await h.newSeller('01711111111', 'rupkotha');
    rival = await h.newSeller('01722222222', 'rival-shop');
  });
  afterEach(() => jest.useRealTimers());
  afterAll(() => h.app.close());

  it('starts a plan from the trial, keeps the days left, and gives credits once', async () => {
    const trialEnd = (await sub()).periodEnd;
    const id = await open({ kind: 'subscription', plan: 'growth', cycle: 'monthly' });
    // The browser and the webhook say "paid", but the payment company doesn't yet.
    await h.http().post('/v1/billing/ipn').type('form').send({ tran_id: id, status: 'VALID', amount: '1999.00' }).expect(200);
    expect((await sub()).status).toBe('trial');
    await paid(id);
    await paid(id);
    const back = await h.http().post(`/v1/billing/return/${id}`).expect(303);
    expect(back.headers.location).toContain(`payment=${id}`);

    const now = await sub();
    expect(now).toMatchObject({ plan: 'growth', status: 'active', paid: 199_900 });
    expect(now.periodEnd.getTime() - trialEnd.getTime()).toBeGreaterThan(27 * DAY);
    expect(await credits()).toBe(30 + 400);
    expect((await overview()).payments).toMatchObject([{ status: 'paid', title: 'Sellora AI Growth, 1 month', amount: 199_900, method: 'bKash' }]);
  });

  it('holds a payment that looks wrong for a person', async () => {
    await paid(await open({ kind: 'subscription', plan: 'starter', cycle: 'monthly' }), { amount: 100 });
    await paid(await open({ kind: 'credits' }), { risky: true });
    expect((await sub()).status).toBe('trial');
    expect(await credits()).toBe(30);
    expect((await h.prisma.payment.findMany({ orderBy: { number: 'asc' } })).map((p) => [p.status, p.problem])).toEqual([['review', 'Paid ৳1 instead of ৳999.'], ['review', 'The payment company marked it as risky.']]);
  });

  it('renews at the end of the period, and upgrades at once for the difference', async () => {
    await buy('starter');
    const { periodEnd } = await sub();
    await buy('starter');
    expect((await sub()).periodEnd.getTime()).toBeGreaterThan(periodEnd.getTime() + 27 * DAY);
    expect(await credits()).toBe(30 + 150);

    await set({ periodStart: days(-15), periodEnd: days(15), paid: 99_900 });
    const quote = (await overview()).quotes.growth.monthly;
    expect(quote).toMatchObject({ action: 'upgrade' });
    expect(Math.abs(quote.discount - 50_000)).toBeLessThanOrEqual(100);
    await buy('growth');
    expect(await sub()).toMatchObject({ plan: 'growth', paid: 199_900 });
    // Growth's credits replace what was left of Starter's.
    expect(await credits()).toBe(30 + 400);
  });

  it('does not use an old discount after the plan changed', async () => {
    await buy('starter');
    await set({ periodStart: days(-15), periodEnd: days(15), paid: 99_900 });
    const old = await open({ kind: 'subscription', plan: 'growth', cycle: 'monthly' });
    await buy('pro');
    await paid(old);
    expect((await sub()).plan).toBe('pro');
    expect(await h.prisma.payment.findUniqueOrThrow({ where: { id: old } })).toMatchObject({ status: 'review' });
  });

  it('keeps a smaller plan for the next period', async () => {
    await buy('growth');
    expect((await h.as(seller, 'post', '/billing/checkout').send({ kind: 'subscription', plan: 'basic', cycle: 'monthly' }).expect(409)).body.error).toBe('later');
    expect((await h.as(seller, 'put', '/billing/next').send({ plan: 'basic' }).expect(200)).body.nextPlan).toBe('basic');
    await h.as(seller, 'put', '/billing/next').send({ plan: 'pro' }).expect(400);
    await set({ periodEnd: days(-1) });
    await billing.sweep();
    await buy('basic');
    expect(await sub()).toMatchObject({ plan: 'basic', status: 'active', nextPlan: null });
  });

  it('gives a yearly plan its credits every month, and never past the end', async () => {
    await buy('starter', 'yearly');
    expect(await credits()).toBe(180);
    const { creditsUntil } = await sub();
    await set({ creditsUntil: days(-1) });
    await billing.sweep();
    await billing.sweep();
    expect(await credits()).toBe(330);
    expect(creditsUntil!.getTime()).toBeLessThan(days(47).getTime());
    await set({ creditsUntil: days(-1), periodEnd: days(-1), status: 'active' });
    await billing.sweep();
    expect(await credits()).toBe(330);
  });

  it('gives a week after the end, then pauses the shop until it is paid', async () => {
    jest.useFakeTimers({ now: new Date('2026-12-23T12:00:00+06:00'), doNotFake: ['nextTick', 'setImmediate', 'setInterval', 'setTimeout', 'clearTimeout', 'clearInterval', 'queueMicrotask'] });
    const product = await h.newProduct(seller);
    h.sms.sent.length = 0;
    await h.prisma.subscription.update({ where: { shopId: rival.shopId }, data: { periodEnd: days(20), status: 'active' } });
    await set({ periodEnd: days(2) });
    await billing.sweep();
    await billing.sweep();
    await set({ periodEnd: days(-1) });
    await billing.sweep();
    expect((await sub()).status).toBe('grace');
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(201);

    await set({ periodEnd: days(-8) });
    await billing.sweep();
    expect(h.sms.sent.map((m) => m.text.replace(/http.*/, ''))).toEqual([
      'Sellora AI: the plan of rupkotha ends on 25 December. Pay here: ',
      'Sellora AI: the plan of rupkotha has ended. Pay by 29 December, or the shop is paused: ',
      'Sellora AI: rupkotha is paused. Your data is safe. Pay to open it again: ',
    ]);
    // Buyers find it closed. The seller can read, but not change.
    await h.http().get('/v1/public/shops/rupkotha').expect(404);
    await h.pub(seller, 'get', '/products').expect(200, { products: [], total: 0, pages: 1 });
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(404);
    expect((await h.as(seller, 'get', '/orders').expect(200)).body.total).toBe(1);
    expect((await h.as(seller, 'patch', '/settings').send({ name: 'New' }).expect(403)).body.error).toBe('paused');
    await h.as(seller, 'post', '/ai/jobs').send({}).expect(403);

    await buy('basic');
    await h.http().get('/v1/public/shops/rupkotha').expect(200);
    await h.as(seller, 'patch', '/settings').send({ name: 'New' }).expect(200);
  });

  it('sells credits and SMS codes on top of the plan', async () => {
    await buy('starter');
    await paid(await open({ kind: 'credits' }));
    await paid(await open({ kind: 'sms' }));
    expect(await credits()).toBe(280);
    expect((await overview()).usage.sms).toEqual({ used: 0, limit: 300, extra: 500 });
    await set({ plan: 'basic' });
    await h.as(seller, 'post', '/billing/checkout').send({ kind: 'credits' }).expect(409);
  });

  it('uses the plan’s SMS codes first, then the bought ones, then lets orders through', async () => {
    await buy('starter');
    const product = await h.newProduct(seller);
    await h.prisma.shop.update({ where: { id: seller.shopId }, data: { verifyMode: 'all', smsExtra: 1 } });
    const order = (n: number) => h.pub(seller, 'post', '/orders').send({ elapsedMs: 60_000, ...h.orderFor(product.id, { phone: `0181111111${n}` }) });
    await order(1).expect(409);
    const month = (await h.prisma.smsUsage.findFirstOrThrow()).month;
    await h.prisma.smsUsage.update({ where: { shopId_month: { shopId: seller.shopId, month } }, data: { used: 300 } });
    await order(2).expect(409);
    expect((await overview()).usage.sms).toEqual({ used: 300, limit: 300, extra: 0 });
    await order(3).expect(201);
  });

  it('covers a second shop with Growth, with shared credits, and pauses it on a smaller plan', async () => {
    const second = { name: 'Second', subdomain: 'second-shop', category: 'clothing', sellerType: 'existing' };
    const make = () => h.http().post('/v1/shops').set('Cookie', seller.cookie).send(second);
    await make().expect(403);
    await buy('growth');
    const other: Seller = { cookie: seller.cookie, shopId: (await make().expect(201)).body.id, subdomain: 'second-shop' };
    await h.http().post('/v1/shops').set('Cookie', seller.cookie).send({ ...second, subdomain: 'third-shop' }).expect(403);
    expect(await credits(other)).toBe(430);
    expect(await overview(other)).toMatchObject({ plan: 'growth', covered: true, quotes: null });
    await h.as(other, 'post', '/billing/checkout').send({ kind: 'credits' }).expect(400);

    const product = await h.newProduct(other);
    await h.as(other, 'post', '/ai/jobs').send({ type: 'page', key: product.id, language: 'en', requestId: '5b1f6a0e-52a6-4f7e-9d1e-0c5f0a9d7a12' }).expect(202);
    const spent = await h.prisma.creditLedger.findMany({ where: { delta: { lt: 0 } } });
    expect(spent.map((l) => l.shopId)).toEqual([seller.shopId]);
    expect(await credits(seller)).toBe(await credits(other));

    await set({ periodEnd: days(-1) });
    await billing.sweep();
    expect((await sub(other)).status).toBe('grace');
    await buy('starter');
    expect((await sub(other)).status).toBe('expired');
    await h.http().get('/v1/public/shops/second-shop').expect(404);
    await buy('growth', 'yearly');
    await h.http().get('/v1/public/shops/second-shop').expect(200);
  });

  it('keeps products past a smaller plan’s limit on sale, but not editable', async () => {
    const limit = PLAN_FEATURES.basic.products!;
    await h.prisma.product.createMany({ data: Array.from({ length: limit }, (_, i) => ({ shopId: seller.shopId, name: `P${i}`, slug: `p${i}`, price: 1000, status: 'active' as const, createdAt: days(-2) })) });
    const newest = await h.newProduct(seller);
    await set({ plan: 'basic', status: 'active' });
    expect(await h.prisma.product.count({ where: { status: 'active' } })).toBe(limit + 1);
    expect((await h.as(seller, 'patch', `/products/${newest.id}`).send({ price: 700 }).expect(403)).body.error).toBe('plan_limit');
    const first = await h.prisma.product.findFirstOrThrow({ where: { slug: 'p0' } });
    await h.as(seller, 'patch', `/products/${first.id}`).send({ status: 'archived' }).expect(200);
    await h.as(seller, 'patch', `/products/${newest.id}`).send({ price: 800 }).expect(200);
  });

  it('stops orders a little past the monthly limit', async () => {
    const product = await h.newProduct(seller);
    await set({ plan: 'basic', status: 'active' });
    const customer = await h.prisma.customer.create({ data: { shopId: seller.shopId, name: 'N', phone: '01811111119' } });
    const make = (from: number, n: number) =>
      h.prisma.order.createMany({
        data: Array.from({ length: n }, (_, i) => ({ shopId: seller.shopId, customerId: customer.id, number: 5000 + from + i, name: 'N', phone: '01811111111', address: 'a', area: 'a', district: 'dhaka', subtotal: 1, deliveryCharge: 0, total: 1, source: 'manual' as const, idempotencyKey: `bulk-${from + i}` })),
      });
    await make(0, 300);
    expect((await h.as(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(403)).body.error).toBe('plan_limit');
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(201);
    await make(300, 60);
    expect((await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(403)).body.error).toBe('refused');
  });

  it('finds a payment whose answer got lost', async () => {
    const id = await open({ kind: 'subscription', plan: 'starter', cycle: 'monthly' });
    pay.answers.set(id, { state: 'paid', amount: 99_900, method: 'Nagad', reference: 'lost', risky: false });
    await h.prisma.payment.update({ where: { id }, data: { createdAt: days(-1), checkedAt: days(-1) } });
    await billing.checkWaiting();
    expect((await sub()).status).toBe('active');
  });

  it('has no pretend payment page once payments are off', async () => {
    const { id } = (await h.as(seller, 'post', '/billing/checkout').send({ kind: 'subscription', plan: 'growth', cycle: 'monthly' }).expect(201)).body;
    const env = await import('../src/config');
    const spy = jest.spyOn(env, 'config').mockReturnValue({ ...env.config(), PAYMENTS_PROVIDER: 'off' });
    try {
      await h.http().get(`/v1/billing/test-page/${id}?answer=pay`).expect(404);
    } finally {
      spy.mockRestore();
    }
    await h.http().get(`/v1/billing/test-page/${id}`).expect(200);
  });

  it('is for the owner only', async () => {
    const id = await open({ kind: 'credits' });
    await h.expectPrivate(seller, rival, [
      ['get', '/billing'],
      ['post', '/billing/checkout', { kind: 'credits' }],
      ['put', '/billing/next', { plan: null }],
      ['get', `/billing/payments/${id}`],
    ]);
    await h.as(rival, 'get', `/billing/payments/${id}`).expect(404);
    const manager = await h.signIn('01733333333');
    const user = await h.prisma.user.findUniqueOrThrow({ where: { phone: '01733333333' } });
    await h.prisma.shopMember.create({ data: { shopId: seller.shopId, userId: user.id, role: 'manager' } });
    await h.as({ ...seller, cookie: manager }, 'get', '/billing').expect(403);
  });
});
