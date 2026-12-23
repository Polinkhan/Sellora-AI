import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { configureApp } from '../src/bootstrap';
import { SESSION_COOKIE } from '../src/config';
import { PrismaService } from '../src/prisma/prisma.service';
import { ConsoleSmsProvider } from '../src/sms/sms';

type Method = 'get' | 'post' | 'patch';
type Seller = { cookie: string; shopId: string; subdomain: string };

describe('Phase 1: products and orders', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let seller: Seller;
  let rival: Seller;
  let keys = 0;

  async function signIn(phone: string): Promise<string> {
    await app.get(AuthService).requestOtp(phone);
    const code = /(\d{6})/.exec(app.get(ConsoleSmsProvider).sent.at(-1)?.text ?? '')?.[1] ?? '';
    const { token } = await app.get(AuthService).verifyOtp(phone, code, 'test');
    return `${SESSION_COOKIE}=${token}`;
  }

  async function newSeller(phone: string, subdomain: string): Promise<Seller> {
    const cookie = await signIn(phone);
    const shop = await request(app.getHttpServer())
      .post('/v1/shops')
      .set('Cookie', cookie)
      .send({ name: subdomain, subdomain, category: 'clothing', sellerType: 'new' })
      .expect(201);
    return { cookie, shopId: shop.body.id, subdomain };
  }

  const as = (who: Seller, method: Method, path: string, shopId = who.shopId) =>
    request(app.getHttpServer())[method](`/v1/shops/${shopId}${path}`).set('Cookie', who.cookie);

  const pub = (method: 'get' | 'post', path: string, subdomain = seller.subdomain) =>
    request(app.getHttpServer())[method](`/v1/public/shops/${subdomain}${path}`);

  const newProduct = async (data: object = {}) =>
    (await as(seller, 'post', '/products').send({ name: 'Red Saree', price: 150000, status: 'active', ...data }).expect(201)).body;

  const orderFor = (productId: string, extra: object = {}, item: object = {}) => ({
    name: 'Nadia Islam',
    phone: '01811111111',
    address: 'House 12, Road 5',
    area: 'Dhanmondi',
    district: 'dhaka-city',
    items: [{ productId, quantity: 1, ...item }],
    idempotencyKey: `test-key-000000-${++keys}`,
    ...extra,
  });

  const stockOf = async (id: string) => (await as(seller, 'get', `/products/${id}`)).body.stock;

  const photo = () =>
    sharp({ create: { width: 2000, height: 1000, channels: 3, background: '#aa3344' } })
      .withExif({ IFD0: { Copyright: 'secret-location' } })
      .jpeg()
      .toBuffer();

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      // Rate limits would trip on the number of requests these tests make.
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);
  });

  beforeEach(async () => {
    await prisma.shop.deleteMany();
    await prisma.otpCode.deleteMany();
    await prisma.user.deleteMany();
    seller = await newSeller('01711111111', 'rupkotha');
    rival = await newSeller('01722222222', 'rival-shop');
  });

  afterAll(async () => {
    await app.close();
  });

  describe('gate', () => {
    it('takes a first order from an uploaded photo to delivery', async () => {
      const image = await as(seller, 'post', '/media').attach('file', await photo(), 'saree.jpg').expect(201);
      const product = await newProduct({ imageIds: [image.body.id], stock: 5 });

      const listed = await pub('get', '/products').expect(200);
      expect(listed.body).toHaveLength(1);
      const shown = await pub('get', '/products/red-saree').expect(200);
      expect(shown.body.images[0].url).toBe(image.body.url);

      const placed = await pub('post', '/orders').send(orderFor(product.id, { phone: '০১৮১১১১১১১১' }, { quantity: 2 })).expect(201);
      expect(placed.body).toEqual({ number: 1001, subtotal: 300000, deliveryCharge: 6000, total: 306000 });
      expect(await stockOf(product.id)).toBe(3);

      const list = await as(seller, 'get', '/orders').expect(200);
      expect(list.body).toMatchObject({ total: 1, counts: { new: 1 } });
      const id = list.body.orders[0].id;
      for (const status of ['confirmed', 'packed', 'shipped', 'delivered']) {
        await as(seller, 'post', `/orders/${id}/status`).send({ status }).expect(200);
      }
      const done = await as(seller, 'get', `/orders/${id}`).expect(200);
      expect(done.body.phone).toBe('01811111111');
      expect(done.body.events.map((e: { status: string }) => e.status)).toEqual([
        'new', 'confirmed', 'packed', 'shipped', 'delivered',
      ]);
      expect(await stockOf(product.id)).toBe(3);

      const overview = await as(seller, 'get', '/overview').expect(200);
      expect(overview.body).toEqual({ newOrders: 0, toShip: 0, ordersToday: 1, salesToday: 306000, activeProducts: 1 });
    });
  });

  describe('shop isolation', () => {
    it('hides every shop route from other sellers and signed-out visitors', async () => {
      const product = await newProduct();
      await pub('post', '/orders').send(orderFor(product.id)).expect(201);
      const order = (await as(seller, 'get', '/orders')).body.orders[0];

      const routes: [Method, string, object?][] = [
        ['get', '/settings'],
        ['patch', '/settings', { name: 'Stolen' }],
        ['get', '/overview'],
        ['get', '/products'],
        ['post', '/products', { name: 'Fake', price: 1000 }],
        ['get', `/products/${product.id}`],
        ['patch', `/products/${product.id}`, { price: 100 }],
        ['post', '/media'],
        ['get', '/orders'],
        ['post', '/orders', orderFor(product.id)],
        ['get', `/orders/${order.id}`],
        ['post', `/orders/${order.id}/status`, { status: 'cancelled' }],
      ];
      for (const [method, path, body] of routes) {
        // The rival asks for the seller's shop directly.
        const direct = await as(rival, method, path, seller.shopId).send(body);
        expect([path, direct.status]).toEqual([path, 404]);
        const signedOut = await request(app.getHttpServer())[method](`/v1/shops/${seller.shopId}${path}`).send(body);
        expect([path, signedOut.status]).toEqual([path, 401]);
      }

      // The rival uses their own shop id with the seller's record ids.
      await as(rival, 'get', `/products/${product.id}`).expect(404);
      await as(rival, 'patch', `/products/${product.id}`).send({ price: 100 }).expect(404);
      await as(rival, 'get', `/orders/${order.id}`).expect(404);
      await as(rival, 'post', `/orders/${order.id}/status`).send({ status: 'cancelled' }).expect(404);
      await as(rival, 'post', '/orders').send(orderFor(product.id)).expect(409);
      await pub('post', '/orders', rival.subdomain).send(orderFor(product.id)).expect(409);
      const image = await as(seller, 'post', '/media').attach('file', await photo(), 'a.jpg').expect(201);
      await as(rival, 'post', '/products').send({ name: 'Copy', price: 1000, imageIds: [image.body.id] }).expect(400);
    });

    it('lets order handlers work on orders but not products or settings', async () => {
      const cookie = await signIn('01733333333');
      const user = await prisma.user.findUniqueOrThrow({ where: { phone: '01733333333' } });
      await prisma.shopMember.create({ data: { shopId: seller.shopId, userId: user.id, role: 'order_handler' } });
      const handler = { ...seller, cookie };
      const product = await newProduct();
      await as(handler, 'get', '/products').expect(200);
      await as(handler, 'post', '/orders').send(orderFor(product.id)).expect(201);
      await as(handler, 'patch', `/products/${product.id}`).send({ price: 100 }).expect(403);
      await as(handler, 'patch', '/settings').send({ name: 'Mine now' }).expect(403);
    });
  });

  describe('products', () => {
    it('shows buyers only active products and never the exact stock', async () => {
      await newProduct({ name: 'Hidden', status: 'draft' });
      const product = await newProduct({ stock: 500 });
      const list = await pub('get', '/products').expect(200);
      expect(list.body.map((p: { name: string }) => p.name)).toEqual(['Red Saree']);
      expect(list.body[0].maxQuantity).toBe(20);
      expect(list.body[0]).not.toHaveProperty('stock');
      await as(seller, 'patch', `/products/${product.id}`).send({ status: 'archived' }).expect(200);
      await pub('get', '/products/red-saree').expect(404);
    });

    it('gives each product its own link and keeps it after a rename', async () => {
      await newProduct();
      const second = await newProduct();
      expect(second.slug).toBe('red-saree-2');
      const renamed = await as(seller, 'patch', `/products/${second.id}`).send({ name: 'Blue Saree' }).expect(200);
      expect(renamed.body).toMatchObject({ name: 'Blue Saree', slug: 'red-saree-2', price: 150000 });
      expect((await newProduct({ name: 'লাল শাড়ি' })).slug).toMatch(/^item-[a-f0-9]{6}$/);
    });

    it('edits options without losing stock changes made by orders', async () => {
      const product = await newProduct({ variants: [{ name: 'S', stock: 5 }, { name: 'M', stock: 5, price: 160000 }] });
      const [s, m] = product.variants;
      await pub('post', '/orders').send(orderFor(product.id, {}, { variantId: m.id, quantity: 2 })).expect(201);
      const updated = await as(seller, 'patch', `/products/${product.id}`)
        .send({ variants: [{ id: m.id, name: 'Medium', price: 160000 }, { name: 'L', stock: 1 }] })
        .expect(200);
      expect(updated.body.variants).toMatchObject([
        { id: m.id, name: 'Medium', stock: 3 },
        { name: 'L', stock: 1 },
      ]);
      await pub('post', '/orders').send(orderFor(product.id, {}, { variantId: s.id })).expect(400);
    });

    it('rejects an old price that is not higher, and files that are not images', async () => {
      await as(seller, 'post', '/products').send({ name: 'Bad', price: 1000, comparePrice: 1000 }).expect(400);
      const bad = await as(seller, 'post', '/media').attach('file', Buffer.from('<svg onload=alert(1)>'), 'x.jpg').expect(400);
      expect(bad.body.error).toBe('invalid_image');
      const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"/>');
      await as(seller, 'post', '/media').attach('file', svg, 'x.png').expect(400);
    });

    it('resizes photos and strips their metadata', async () => {
      const image = (await as(seller, 'post', '/media').attach('file', await photo(), 'a.jpg').expect(201)).body;
      expect(image).toMatchObject({ width: 1600, height: 800 });
      const res = await request(app.getHttpServer()).get(new URL(image.url).pathname).expect(200);
      expect(res.headers['content-type']).toBe('image/jpeg');
      expect((await sharp(res.body).metadata()).exif).toBeUndefined();
      await request(app.getHttpServer()).get(new URL(image.thumbUrl).pathname).expect(200);
      await request(app.getHttpServer()).get(`/v1/media/${seller.shopId}/..%2f..%2fpackage.json`).expect(404);
      await request(app.getHttpServer()).get(`/v1/media/${seller.shopId}/${'a'.repeat(24)}.jpg`).expect(404);
    });
  });

  describe('orders', () => {
    it('ignores prices and charges sent by the buyer', async () => {
      const product = await newProduct();
      const placed = await pub('post', '/orders')
        .send(orderFor(product.id, { total: 1, deliveryCharge: 0, district: 'sylhet' }, { unitPrice: 1 }))
        .expect(201);
      expect(placed.body).toMatchObject({ subtotal: 150000, deliveryCharge: 12000, total: 162000 });
    });

    it('never oversells when buyers order at the same moment', async () => {
      const product = await newProduct({ stock: 3 });
      const results = await Promise.all(
        Array.from({ length: 8 }, (_, i) => pub('post', '/orders').send(orderFor(product.id, { phone: `0181111111${i}` }))),
      );
      expect(results.filter((r) => r.status === 201)).toHaveLength(3);
      expect(results.filter((r) => r.status === 409)).toHaveLength(5);
      expect(await stockOf(product.id)).toBe(0);
      const numbers = results.flatMap((r) => (r.status === 201 ? [r.body.number] : [])).sort();
      expect(numbers).toEqual([1001, 1002, 1003]);
    });

    it('creates one order when the buyer taps twice', async () => {
      const product = await newProduct({ stock: 5 });
      const body = orderFor(product.id);
      const [a, b] = await Promise.all([pub('post', '/orders').send(body), pub('post', '/orders').send(body)]);
      expect(a.body.number).toBe(b.body.number);
      expect(await stockOf(product.id)).toBe(4);
      expect((await as(seller, 'get', '/orders')).body.total).toBe(1);
    });

    it('flags a repeat order and shows the buyer history', async () => {
      const product = await newProduct();
      await pub('post', '/orders').send(orderFor(product.id)).expect(201);
      await pub('post', '/orders').send(orderFor(product.id)).expect(201);
      const { orders } = (await as(seller, 'get', '/orders')).body;
      expect(orders.map((o: { riskFlags: string[] }) => o.riskFlags)).toEqual([['duplicate'], []]);
      const detail = await as(seller, 'get', `/orders/${orders[0].id}`).expect(200);
      expect(detail.body.customer).toEqual({ otherOrders: 1, delivered: 0, returned: 0, cancelled: 0 });
      expect(detail.body).not.toHaveProperty('idempotencyKey');
    });

    it('puts stock back once on cancel and refuses skipped steps', async () => {
      const product = await newProduct({ stock: 5 });
      await pub('post', '/orders').send(orderFor(product.id, {}, { quantity: 2 })).expect(201);
      const id = (await as(seller, 'get', '/orders')).body.orders[0].id;
      await as(seller, 'post', `/orders/${id}/status`).send({ status: 'delivered' }).expect(409);
      const cancels = await Promise.all(
        [1, 2].map(() => as(seller, 'post', `/orders/${id}/status`).send({ status: 'cancelled' })),
      );
      expect(cancels.map((r) => r.status).sort()).toEqual([200, 409]);
      expect(await stockOf(product.id)).toBe(5);
    });

    it('requires an option when the product has them', async () => {
      const product = await newProduct({ variants: [{ name: 'S' }] });
      const res = await pub('post', '/orders').send(orderFor(product.id)).expect(400);
      expect(res.body.error).toBe('choose_option');
    });

    it('searches by number, phone and name', async () => {
      const product = await newProduct();
      await pub('post', '/orders').send(orderFor(product.id)).expect(201);
      await pub('post', '/orders').send(orderFor(product.id, { name: 'Karim Mia', phone: '01922222222' })).expect(201);
      const found = async (search: string) =>
        (await as(seller, 'get', `/orders?search=${encodeURIComponent(search)}`)).body.orders.map((o: { name: string }) => o.name);
      expect(await found('#1002')).toEqual(['Karim Mia']);
      expect(await found('+880 1922-222222')).toEqual(['Karim Mia']);
      expect(await found('nadia')).toEqual(['Nadia Islam']);
      expect(await found('nobody')).toEqual([]);
    });

    it('takes manual orders with an agreed delivery charge', async () => {
      const product = await newProduct();
      const res = await as(seller, 'post', '/orders').send(orderFor(product.id, { deliveryCharge: 3000 })).expect(201);
      expect(res.body).toMatchObject({ source: 'manual', deliveryCharge: 3000, total: 153000 });
    });
  });

  it('applies new delivery settings and opens only public routes to other sites', async () => {
    const product = await newProduct();
    await as(seller, 'patch', '/settings').send({ deliveryInside: 7000, freeDeliveryMin: 300000, language: 'bn' }).expect(200);
    const shop = await pub('get', '').set('Origin', 'http://rupkotha.localhost:3001').expect(200);
    expect(shop.headers['access-control-allow-origin']).toBe('*');
    expect(shop.body).toMatchObject({ language: 'bn', name: 'rupkotha' });
    const one = await pub('post', '/orders').send(orderFor(product.id)).expect(201);
    expect(one.body.deliveryCharge).toBe(7000);
    const two = await pub('post', '/orders').send(orderFor(product.id, {}, { quantity: 2 })).expect(201);
    expect(two.body.deliveryCharge).toBe(0);

    const settings = await as(seller, 'get', '/settings').set('Origin', 'http://evil.example');
    expect(settings.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });
});
