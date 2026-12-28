import { parseSheet } from '@sellora/shared';
import { startApp, type Harness, type Seller } from './harness';

describe('Phase 1: customers, staff and exports', () => {
  let h: Harness;
  let seller: Seller;
  let rival: Seller;

  beforeAll(async () => {
    h = await startApp();
  });
  beforeEach(async () => {
    await h.reset();
    seller = await h.newSeller('01711111111', 'rupkotha');
    rival = await h.newSeller('01722222222', 'rival-shop');
    h.sms.sent.length = 0;
  });
  afterAll(() => h.app.close());

  it('builds the customer list from orders', async () => {
    const { id } = await h.newProduct(seller);
    const place = async (extra: object = {}) => {
      await h.pub(seller, 'post', '/orders').send(h.orderFor(id, extra)).expect(201);
      return (await h.as(seller, 'get', '/orders')).body.orders[0].id as string;
    };
    await h.advance(seller, await place(), 'confirmed', 'packed', 'shipped', 'delivered');
    await h.advance(seller, await place(), 'confirmed', 'packed', 'shipped', 'returned');
    await place({ phone: '01911111111', name: 'Rahim 100%' });

    const list = (await h.as(seller, 'get', '/customers?sort=orders').expect(200)).body;
    expect(list).toMatchObject({ total: 2, pages: 1 });
    expect(list.customers[0]).toMatchObject({ phone: '01811111111', orders: 2, delivered: 1, returned: 1, spent: 156000 });
    const found = async (q: string) =>
      (await h.as(seller, 'get', `/customers?search=${encodeURIComponent(q)}`).expect(200)).body.customers.map((c: { name: string }) => c.name);
    expect(await found('nadia')).toEqual(['Nadia Islam']);
    expect(await found('০১৯১১১১১১১১')).toEqual(['Rahim 100%']);
    expect(await found('100%')).toEqual(['Rahim 100%']);
    expect(await found('%')).toEqual(['Rahim 100%']);

    const one = (await h.as(seller, 'get', `/customers/${list.customers[0].id}`).expect(200)).body;
    expect(one).toMatchObject({ spent: 156000, address: { area: 'Dhanmondi' } });
    expect(one.orders).toHaveLength(2);
    expect((await h.as(rival, 'get', '/customers').expect(200)).body.customers).toEqual([]);
    await h.as(rival, 'get', `/customers/${list.customers[0].id}`).expect(404);
  });

  it('exports a shop, safe to open in Excel and ready to import again', async () => {
    const { id } = await h.newProduct(seller, { variants: [{ name: 'M', price: 160000, stock: 2 }] });
    const product = (await h.as(seller, 'get', `/products/${id}`)).body;
    const order = h.orderFor(id, { name: '=1+1', items: [{ productId: id, variantId: product.variants[0].id, quantity: 1 }] });
    await h.pub(seller, 'post', '/orders').send(order).expect(201);
    const csv = async (kind: string) => parseSheet((await h.as(seller, 'get', `/export/${kind}`).expect(200)).text);
    expect((await csv('orders'))[1]).toEqual(expect.arrayContaining(['1001', "'=1+1", '01811-111111', '1660']));
    expect((await csv('customers'))[1]!.slice(1, 5)).toEqual(['01811-111111', '1', '0', '0']);
    expect((await csv('products'))[1]!.slice(0, 7)).toEqual(['Red Saree', '1600', '', '', '1', '', 'M']);
    await h.as(seller, 'get', '/export/users').expect(400);
  });

  it('adds staff who accept, limits them by role and plan, and removes them at once', async () => {
    const invited = await h.as(seller, 'post', '/staff/invites').send({ phone: '01733333333', role: 'order_handler' }).expect(201);
    expect(invited.body.invites).toMatchObject([{ phone: '01733333333', role: 'order_handler' }]);
    expect(h.sms.sent.map((s) => s.to)).toEqual(['01733333333']);
    await h.as(seller, 'post', '/staff/invites').send({ phone: '01733333333', role: 'manager' }).expect(201);
    expect(h.sms.sent).toHaveLength(1);

    const cookie = await h.signIn('01733333333');
    const mine = (await h.http().get('/v1/invites').set('Cookie', cookie).expect(200)).body;
    expect(mine).toMatchObject([{ shopName: 'rupkotha', role: 'manager' }]);
    // Nobody else can use the invitation.
    await h.http().post(`/v1/invites/${mine[0].id}/accept`).set('Cookie', rival.cookie).expect(404);
    const staff = { ...seller, cookie };
    await h.as(staff, 'get', '/orders').expect(404);
    await h.http().post(`/v1/invites/${mine[0].id}/accept`).set('Cookie', cookie).expect(204);
    await h.as(staff, 'patch', '/settings').send({ name: 'Rupkotha' }).expect(200);
    await h.as(staff, 'get', '/staff').expect(403);

    // Starter includes two people.
    await h.as(seller, 'post', '/staff/invites').send({ phone: '01744444444', role: 'manager' }).expect(201);
    const full = await h.as(seller, 'post', '/staff/invites').send({ phone: '01755555555', role: 'manager' }).expect(403);
    expect(full.body.error).toBe('plan_limit');
    await h.as(seller, 'post', '/staff/invites').send({ phone: '01711111111', role: 'manager' }).expect(409);

    const { members } = (await h.as(seller, 'get', '/staff').expect(200)).body;
    const owner = members.find((m: { role: string }) => m.role === 'owner');
    const helper = members.find((m: { role: string }) => m.role === 'manager');
    await h.as(seller, 'patch', `/staff/${helper.id}`).send({ role: 'order_handler' }).expect(200);
    await h.as(staff, 'patch', '/settings').send({ name: 'Again' }).expect(403);
    await h.as(staff, 'get', '/export/orders').expect(403);
    await h.as(seller, 'delete', `/staff/${owner.id}`).expect(404);
    await h.as(seller, 'patch', `/staff/${owner.id}`).send({ role: 'manager' }).expect(404);
    await h.as(rival, 'delete', `/staff/${helper.id}`).expect(404);
    await h.as(seller, 'delete', `/staff/${helper.id}`).expect(200);
    await h.as(staff, 'get', '/orders').expect(404);
  });

  it('keeps products within the plan, and lets archived ones make room', async () => {
    await h.setPlan(seller, 'basic');
    const products = Array.from({ length: 30 }, (_, i) => ({ name: `Item ${i}`, price: 1000 }));
    await h.as(seller, 'post', '/products/import').send({ products: [...products, { name: 'One more', price: 1000 }] }).expect(403);
    await h.as(seller, 'post', '/products/import').send({ products }).expect(201);
    await h.as(seller, 'post', '/products').send({ name: 'One more', price: 1000 }).expect(403);
    const [first] = (await h.as(seller, 'get', '/products')).body;
    await h.as(seller, 'patch', `/products/${first.id}`).send({ status: 'archived' }).expect(200);
    await h.newProduct(seller);
    await h.as(seller, 'patch', `/products/${first.id}`).send({ status: 'active' }).expect(403);
  });

  it('saves the seller’s name and language, and hides everything from other shops', async () => {
    const saved = await h.http().patch('/v1/auth/me').set('Cookie', seller.cookie).send({ name: 'Polin', language: 'bn', phone: '01799999999' }).expect(200);
    expect(saved.body).toMatchObject({ name: 'Polin', language: 'bn', phone: '01711111111' });
    await h.expectPrivate(seller, rival, [
      ['get', '/customers'],
      ['get', '/customers/x'],
      ['get', '/export/orders'],
      ['get', '/staff'],
      ['post', '/staff/invites', { phone: '01733333333', role: 'manager' }],
      ['delete', '/staff/invites/x'],
      ['patch', '/staff/x', { role: 'manager' }],
      ['delete', '/staff/x'],
      ['get', '/categories'],
      ['put', '/categories', { categories: [] }],
    ]);
  });
});
