import { shortName } from '../src/reviews/reviews.service';
import { startApp, type Harness, type Seller } from './harness';

describe('Promo codes, order tracking, reviews and profit', () => {
  let h: Harness;
  let seller: Seller;
  let product: { id: string; slug: string };
  const code = (body: object) => h.as(seller, 'post', '/discounts').send({ code: 'EID10', kind: 'percent', value: 10, ...body });
  const buy = (extra: object = {}, quantity = 1, id = product.id) => h.pub(seller, 'post', '/orders').send(h.orderFor(id, extra, quantity));
  const orderId = async (number: number) => (await h.prisma.order.findFirstOrThrow({ where: { shopId: seller.shopId, number } })).id;

  beforeAll(async () => {
    h = await startApp();
  });
  beforeEach(async () => {
    await h.reset();
    seller = await h.newSeller('01711111111', 'rupkotha');
    await h.setPlan(seller, 'pro');
    product = await h.newProduct(seller, { cost: 90000, stock: 50 });
  });
  afterAll(() => h.app.close());

  describe('promo codes', () => {
    it('takes money off, and shows it everywhere the total is shown', async () => {
      await code({}).expect(201);
      expect((await h.pub(seller, 'post', '/promo').send({ code: 'eid 10', subtotal: 150000 }).expect(200)).body).toEqual({ code: 'EID10', kind: 'percent', value: 10, minSubtotal: 0 });
      const placed = await buy({ promo: 'eid 10' }).expect(201);
      expect(placed.body).toMatchObject({ subtotal: 150000, deliveryCharge: 6000, discount: 15000, total: 141000 });
      const id = await orderId(placed.body.number);
      expect((await h.as(seller, 'get', `/orders/${id}`)).body).toMatchObject({ discount: 15000, discountCode: 'EID10', total: 141000 });
      expect((await h.as(seller, 'get', `/orders/print?ids=${id}`)).body.orders[0]).toMatchObject({ discount: 15000 });
      expect((await h.as(seller, 'get', '/discounts')).body).toMatchObject([{ code: 'EID10', orders: 1, sales: 141000, given: 15000 }]);
      expect((await h.as(seller, 'patch', `/orders/${id}`).send({ deliveryCharge: 0 }).expect(200)).body.total).toBe(135000);
      await h.as(seller, 'patch', `/orders/${id}`).send({ discount: 200000 }).expect(400);
      expect((await h.as(seller, 'patch', `/orders/${id}`).send({ discount: 0 }).expect(200)).body.total).toBe(150000);
    });

    it('refuses codes that are wrong, over, too small or used up, and takes no stock', async () => {
      await code({ minSubtotal: 200000 }).expect(201);
      await code({ code: 'OLD', endsOn: '2020-01-01' }).expect(400);
      await code({}).expect(400);
      expect((await buy({ promo: 'NOPE' }).expect(400)).body.error).toBe('promo_unknown');
      expect((await buy({ promo: 'EID10' }).expect(400)).body).toMatchObject({ error: 'promo_min', min: 200000 });
      expect((await h.as(seller, 'get', `/products/${product.id}`)).body.stock).toBe(50);

      const { id } = (await code({ code: 'ONCE', maxUses: 2 }).expect(201)).body;
      const first = await buy({ promo: 'ONCE' }).expect(201);
      expect((await buy({ promo: 'ONCE' }).expect(400)).body.error).toBe('promo_used');
      await buy({ promo: 'ONCE', phone: '01822222222' }).expect(201);
      expect((await buy({ promo: 'ONCE', phone: '01833333333' }).expect(400)).body.error).toBe('promo_unknown');
      // A cancelled order gives its use back.
      await h.advance(seller, await orderId(first.body.number), 'cancelled');
      await buy({ promo: 'ONCE' }).expect(201);
      await h.as(seller, 'patch', `/discounts/${id}`).send({ active: false }).expect(200);
      await h.pub(seller, 'post', '/promo').send({ code: 'ONCE', subtotal: 150000 }).expect(400);
      // Orders remember the code after it is gone.
      await h.as(seller, 'delete', `/discounts/${id}`).expect(204);
      expect(await h.prisma.order.count({ where: { discountCode: 'ONCE' } })).toBe(3);
    });

    it('gives free delivery, and lets two buyers at once share the last use only once', async () => {
      await code({ code: 'FREEDEL', kind: 'delivery', maxUses: 1 }).expect(201);
      const both = await Promise.all([buy({ promo: 'FREEDEL', district: 'sylhet' }), buy({ promo: 'FREEDEL', phone: '01822222222', district: 'sylhet' })]);
      expect(both.map((r) => r.status).sort()).toEqual([201, 400]);
      expect(both.find((r) => r.status === 201)!.body).toMatchObject({ deliveryCharge: 12000, discount: 12000, total: 150000 });
    });

    it('takes a discount agreed on the phone', async () => {
      const made = await h.as(seller, 'post', '/orders').send(h.orderFor(product.id, { discount: 10000 })).expect(201);
      expect(made.body).toMatchObject({ discount: 10000, discountCode: null, total: 146000 });
      await h.as(seller, 'post', '/orders').send(h.orderFor(product.id, { discount: 160000 })).expect(400);
      // Buyers can't give themselves one.
      expect((await buy({ discount: 100000, phone: '01822222222' }).expect(201)).body.discount).toBe(0);
    });
  });

  describe('order tracking', () => {
    it('shows an order only with its number and its phone, and nothing private', async () => {
      const { number } = (await buy().expect(201)).body;
      await h.advance(seller, await orderId(number), 'confirmed');
      const track = (body: object) => h.pub(seller, 'post', '/orders/track').send(body);
      const seen = (await track({ number, phone: '+8801811111111' }).expect(200)).body;
      expect(seen).toMatchObject({ number, status: 'confirmed', total: 156000, events: [{ status: 'new' }, { status: 'confirmed' }], items: [{ slug: product.slug, review: null }] });
      expect(JSON.stringify(seen)).not.toMatch(/Nadia|House 12|01811111111|90000/);
      const wrong = [await track({ number, phone: '01899999999' }).expect(404), await track({ number: number + 1, phone: '01811111111' }).expect(404)];
      expect(wrong[0]!.body).toEqual(wrong[1]!.body);
      const rival = await h.newSeller('01722222222', 'rival');
      await h.pub(rival, 'post', '/orders/track').send({ number, phone: '01811111111' }).expect(404);
    });
  });

  describe('reviews', () => {
    it('come from buyers who received the product, and wait for the seller', async () => {
      const { number } = (await buy({ name: 'Md. Karim Uddin' }).expect(201)).body;
      const write = (body: object = {}) => h.pub(seller, 'post', '/reviews').send({ number, phone: '01811111111', productId: product.id, rating: 5, text: 'Lovely', ...body });
      await write().expect(403);
      await h.advance(seller, await orderId(number), 'confirmed', 'packed', 'shipped', 'delivered');
      await write({ rating: 6 }).expect(400);
      await write({ phone: '01822222222' }).expect(404);
      await write({ productId: 'other' }).expect(404);
      await write().expect(200);
      const page = async () => (await h.pub(seller, 'get', `/products/${product.slug}`)).body;
      expect(await page()).toMatchObject({ rating: null, reviews: [] });

      const { reviews, counts } = (await h.as(seller, 'get', '/reviews?status=waiting').expect(200)).body;
      expect([reviews[0].name, reviews[0].orderNumber, counts]).toEqual(['Karim', number, { waiting: 1 }]);
      await h.as(seller, 'patch', `/reviews/${reviews[0].id}`).send({ status: 'shown', reply: 'Thank you!' }).expect(200);
      expect(await page()).toMatchObject({ rating: { average: 5, count: 1 }, reviews: [{ name: 'Karim', rating: 5, text: 'Lovely', reply: 'Thank you!' }] });
      expect((await h.pub(seller, 'get', '/products')).body.products[0].rating).toEqual({ average: 5, count: 1 });

      // Changed words are read again first.
      await write({ rating: 2, text: 'Broke' }).expect(200);
      expect(await page()).toMatchObject({ rating: null, reviews: [] });
      expect(await h.prisma.review.count()).toBe(1);
    });

    it('shows only part of a name', () => {
      expect(['Nadia Islam', 'Mst. Rahima Begum', 'মোঃ করিম উদ্দিন', 'Md'].map(shortName)).toEqual(['Nadia', 'Rahima', 'করিম', 'Md']);
    });
  });

  describe('profit', () => {
    it('counts finished orders with the cost they had then', async () => {
      await code({}).expect(201);
      const first = (await buy({ promo: 'EID10' }, 2).expect(201)).body.number;
      const back = (await buy({ phone: '01822222222' }).expect(201)).body.number;
      await buy({ phone: '01833333333' }).expect(201);
      await h.advance(seller, await orderId(first), 'confirmed', 'packed', 'shipped', 'delivered');
      await h.advance(seller, await orderId(back), 'confirmed', 'packed', 'shipped', 'returned');
      for (const [n, status] of [[first, 'delivered'], [back, 'returned']] as const) {
        await h.prisma.shipment.create({ data: { shopId: seller.shopId, orderId: await orderId(n), provider: 'mock', status, cod: 0, weight: 500, charge: 5000 } });
      }
      await h.as(seller, 'patch', `/products/${product.id}`).send({ cost: 100 }).expect(200);
      const { money } = (await h.as(seller, 'get', '/reports?days=7').expect(200)).body;
      expect(money).toEqual({ delivered: 1, returned: 1, products: 300000, delivery: 6000, discounts: 30000, cost: 180000, courier: 10000, unknown: 0 });
    });

    it('keeps the cost from buyers and from people who only pack', async () => {
      expect(JSON.stringify((await h.pub(seller, 'get', `/products/${product.slug}`)).body)).not.toContain('cost');
      const cookie = await h.signIn('01744444444');
      const user = await h.prisma.user.findUniqueOrThrow({ where: { phone: '01744444444' } });
      await h.prisma.shopMember.create({ data: { shopId: seller.shopId, userId: user.id, role: 'order_handler' } });
      const helper = { ...seller, cookie };
      expect((await h.as(helper, 'get', '/products')).body[0].cost).toBeNull();
      expect((await h.as(helper, 'get', `/products/${product.id}`)).body.cost).toBeNull();
      expect((await h.as(seller, 'get', `/products/${product.id}`)).body.cost).toBe(90000);
      await h.as(helper, 'get', '/discounts').expect(403);
      await h.as(helper, 'get', '/reviews').expect(403);
    });
  });

  it('stays private', async () => {
    const rival = await h.newSeller('01722222222', 'rival');
    await h.expectPrivate(seller, rival, [['get', '/discounts'], ['post', '/discounts', { code: 'EID10', kind: 'percent', value: 10 }], ['patch', '/discounts/x', { active: false }], ['delete', '/discounts/x'], ['get', '/reviews'], ['patch', '/reviews/x', { status: 'shown' }]]);
  });
});
