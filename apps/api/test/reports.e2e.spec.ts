import { CleanupService } from '../src/checks/cleanup.service';
import { startApp, type Harness, type Seller } from './harness';

describe('Phase 5: reports', () => {
  let h: Harness;
  let seller: Seller;
  let product: { id: string; slug: string };
  const visit = (body: object, agent = 'Mozilla/5.0 (Linux; Android 14)') => h.pub(seller, 'post', '/visits').set('User-Agent', agent).send(body).expect(204);
  const report = async (days = 30) => (await h.as(seller, 'get', `/reports?days=${days}`).expect(200)).body;

  beforeAll(async () => {
    h = await startApp();
  });
  beforeEach(async () => {
    await h.reset();
    seller = await h.newSeller('01711111111', 'rupkotha');
    await h.setPlan(seller, 'pro');
    product = await h.newProduct(seller);
  });
  afterAll(() => h.app.close());

  it('adds up visits, and leaves programs out', async () => {
    const post = (await h.as(seller, 'post', '/posts').send({ productId: product.id }).expect(201)).body;
    const ref = post.link.split('ref=')[1];
    await visit({ slug: product.slug, source: 'facebook', ref, first: true });
    await visit({ slug: product.slug, source: 'facebook' });
    await visit({ slug: product.slug, source: 'facebook', start: true });
    await visit({ slug: 'no-such-product', source: 'direct', first: true });
    await visit({ source: 'facebook', first: true }, 'facebookexternalhit/1.1');
    await h.pub(seller, 'post', '/visits').send({ source: 'made up' }).expect(400);
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id, { ref }, 2)).expect(201);
    await h.as(seller, 'post', '/orders').send(h.orderFor(product.id, { phone: '01822222222' })).expect(201);

    const r = await report(7);
    expect(r).toMatchObject({ inPlan: true, now: { visitors: 2, starts: 1, orders: 2, shopOrders: 1 }, before: { visitors: 0, orders: 0, sales: 0 }, buyers: { first: 2, again: 0 } });
    expect(r.days).toHaveLength(7);
    expect(r.days.at(-1)).toMatchObject({ day: r.to, visitors: 2, orders: 2, sales: r.now.sales });
    expect(r.sources).toEqual(expect.arrayContaining([{ source: 'facebook', visitors: 1 }, { source: 'direct', visitors: 1 }]));
    expect(r.products).toEqual([{ id: product.id, name: 'Red Saree', views: 2, sold: 3, sales: 450000 }]);
    expect(r.posts).toMatchObject([{ id: post.id, visits: 1, orders: 1 }]);
    expect(r.hours.reduce((a: number, b: number) => a + b)).toBe(1);
  });

  it('compares with the days before, by the day in Dhaka', async () => {
    const place = (phone: string) => h.pub(seller, 'post', '/orders').send(h.orderFor(product.id, { phone })).expect(201);
    await place('01811111111');
    await place('01822222222');
    await place('01833333333');
    const orders = await h.prisma.order.findMany({ orderBy: { number: 'asc' } });
    const { from } = await report(7);
    // 1 AM in Dhaka is still the day before in UTC.
    await h.prisma.order.update({ where: { id: orders[0]!.id }, data: { createdAt: new Date(`${from}T01:00:00+06:00`), status: 'returned' } });
    await h.prisma.order.update({ where: { id: orders[1]!.id }, data: { createdAt: new Date(Date.parse(`${from}T00:00:00+06:00`) - 1000) } });
    await h.prisma.order.update({ where: { id: orders[2]!.id }, data: { status: 'cancelled' } });
    const r = await report(7);
    expect([r.now.orders, r.before.orders]).toEqual([1, 1]);
    expect(r.days[0]).toMatchObject({ day: from, orders: 1 });
    expect(r.districts).toEqual([{ district: 'dhaka-city', delivered: 0, returned: 1 }]);
  });

  it('is part of Pro, while visits are counted for everyone', async () => {
    await h.setPlan(seller, 'growth');
    await visit({ first: true });
    expect(await report()).toEqual({ inPlan: false });
    await h.setPlan(seller, 'pro');
    expect((await report()).now.visitors).toBe(1);
    await h.as(seller, 'get', '/reports?days=8').expect(400);
  });

  it('stays private, and forgets old counts', async () => {
    const rival = await h.newSeller('01722222222', 'rival');
    await h.expectPrivate(seller, rival, [['get', '/reports']]);
    await visit({ first: true });
    await h.prisma.visits.updateMany({ data: { day: new Date(Date.now() - 401 * 24 * 60 * 60_000) } });
    await h.app.get(CleanupService).run();
    expect(await h.prisma.visits.count()).toBe(0);
  });
});
