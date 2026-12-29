import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import { pageFromTemplate, readProductSheet } from '@sellora/shared';
import sharp from 'sharp';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { configureApp } from '../src/bootstrap';
import { SESSION_COOKIE } from '../src/config';
import { PrismaService } from '../src/prisma/prisma.service';
import { ConsoleSmsProvider } from '../src/sms/sms';

type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';
type Seller = { cookie: string; shopId: string; subdomain: string };

describe('Phase 1: products and orders', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let seller: Seller;
  let rival: Seller;
  let keys = 0;

  async function signIn(phone: string): Promise<string> {
    await app.get(AuthService).requestOtp({ phone });
    const code = /(\d{6})/.exec(app.get(ConsoleSmsProvider).sent.at(-1)?.text ?? '')?.[1] ?? '';
    const { token } = await app.get(AuthService).verifyOtp({ phone }, code, 'test');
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
      expect(listed.body.products).toHaveLength(1);
      const shown = await pub('get', '/products/red-saree').expect(200);
      expect(shown.body.images[0].url).toBe(image.body.url);

      const placed = await pub('post', '/orders').send(orderFor(product.id, { phone: '০১৮১১১১১১১১' }, { quantity: 2 })).expect(201);
      expect(placed.body).toEqual({ number: 1001, subtotal: 300000, deliveryCharge: 6000, discount: 0, total: 306000 });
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
      const { days, recent, ...counts } = overview.body;
      expect(counts).toEqual({
        newOrders: 0, toShip: 0, ordersToday: 1, salesToday: 306000, activeProducts: 1, toCheck: 0, incomplete: 0, notBooked: 0, reviews: 0,
        done: { product: true, design: false, facebook: false, courier: false, order: true },
        salesBefore: 0, ended: { delivered: 1, returned: 0 },
        best: [{ id: product.id, name: 'Red Saree', sold: 2, sales: 300000, photo: image.body.thumbUrl }],
        low: [{ id: product.id, name: 'Red Saree', option: null, stock: 3, photo: image.body.thumbUrl }],
      });
      // Every day of the chart is there, days without orders too. The last one is today in Dhaka.
      expect(days).toHaveLength(14);
      expect(days[13]).toEqual({ day: new Date(Date.now() + 6 * 3600_000).toISOString().slice(0, 10), orders: 1, sales: 306000 });
      expect(days.slice(0, 13).every((d: { orders: number; sales: number }) => d.orders === 0 && d.sales === 0)).toBe(true);
      expect(recent).toEqual([expect.objectContaining({ id, number: 1001, status: 'delivered', total: 306000, items: [{ name: 'Red Saree', quantity: 2 }] })]);
    });
  });

  describe('shop isolation', () => {
    it('hides every shop route from other sellers and signed-out visitors', async () => {
      const product = await newProduct();
      await pub('post', '/orders').send(orderFor(product.id)).expect(201);
      const order = (await as(seller, 'get', '/orders')).body.orders[0];
      const home = pageFromTemplate('launch', 'home', 'en');
      await as(seller, 'post', '/pages/home/publish').send({ spec: home }).expect(201);
      const version = (await as(seller, 'get', '/pages/home/versions')).body[0].id;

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
        ['get', '/pages'],
        ['get', '/pages/home'],
        ['put', '/pages/home/draft', { spec: home }],
        ['post', '/pages/home/publish', { spec: home }],
        ['delete', '/pages/home'],
        ['get', '/pages/home/versions'],
        ['get', `/pages/home/versions/${version}`],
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
      await as(rival, 'get', `/pages/${product.id}`).expect(404);
      await as(rival, 'get', `/pages/home/versions/${version}`).expect(404);
      const stolen = { ...home, sections: [{ id: 'g', type: 'gallery', variant: 'grid', props: { imageIds: [image.body.id] } }] };
      await as(rival, 'put', '/pages/home/draft').send({ spec: stolen }).expect(400);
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
      expect(list.body.products.map((p: { name: string }) => p.name)).toEqual(['Red Saree']);
      expect(list.body.products[0].maxQuantity).toBe(20);
      expect(list.body.products[0]).not.toHaveProperty('stock');
      await as(seller, 'patch', `/products/${product.id}`).send({ status: 'archived' }).expect(200);
      await pub('get', '/products/red-saree').expect(404);
    });

    it('shows a large shop page by page, with search', async () => {
      const names = Array.from({ length: 60 }, (_, i) => ({ name: `Saree ${i}`, price: 1000 + i, category: i % 2 ? 'Cotton' : 'Silk' }));
      await as(seller, 'post', '/products/import').send({ products: names, show: true }).expect(201);
      const read = async (query: string) => (await pub('get', `/products${query}`).expect(200)).body as { products: { id: string; name: string; slug: string }[]; total: number; pages: number };
      const [one, two] = [await read(''), await read('?page=2')];
      expect([one.total, one.pages, one.products.length, two.products.length]).toEqual([60, 2, 48, 12]);
      expect(new Set([...one.products, ...two.products].map((p) => p.id)).size).toBe(60);
      expect(await read('?category=cotton')).toMatchObject({ total: 30, pages: 1 });
      expect((await read('?q=saree%2059')).products.map((p) => p.name)).toEqual(['Saree 59']);
      expect((await read('?q=silk')).total).toBe(30);
      // The cart asks for its own products, however old they are.
      const old = two.products[11]!;
      expect((await read(`?ids=${old.id},nothing`)).products.map((p) => p.id)).toEqual([old.id]);
      expect((await read('?ids=')).total).toBe(0);
      expect((await pub('get', '/product-links').expect(200)).body).toHaveLength(60);
      expect((await read('?page=x')).products).toHaveLength(48);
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

    it('groups products, and keeps them when a category is removed', async () => {
      const saved = (await as(seller, 'put', '/categories').send({ categories: [{ name: 'Sarees' }, { name: 'শাল' }] }).expect(200)).body;
      const [sarees, shawls] = saved;
      const product = await newProduct({ categoryId: sarees.id });
      expect((await pub('get', '').expect(200)).body.categories).toEqual([{ name: 'Sarees', slug: 'sarees' }]);
      expect((await pub('get', '/products').expect(200)).body.products[0].category).toBe('sarees');

      const theirs = (await as(rival, 'put', '/categories').send({ categories: [{ name: 'Sarees' }] }).expect(200)).body[0];
      await as(seller, 'patch', `/products/${product.id}`).send({ categoryId: theirs.id }).expect(400);
      await as(seller, 'put', '/categories').send({ categories: [{ id: theirs.id, name: 'Mine now' }] }).expect(400);
      expect((await as(rival, 'get', '/categories').expect(200)).body[0].name).toBe('Sarees');

      const after = await as(seller, 'put', '/categories').send({ categories: [{ id: shawls.id, name: 'Shawls' }] }).expect(200);
      expect(after.body).toEqual([{ id: shawls.id, name: 'Shawls', slug: shawls.slug, products: 0 }]);
      expect((await as(seller, 'get', `/products/${product.id}`).expect(200)).body.category).toBeNull();
    });

    it('imports a sheet in one go, or not at all', async () => {
      const { products } = readProductSheet('Name,Price,Category,Option,Stock\nT-shirt,500,Tops,M,3\nT-shirt,550,Tops,L,2\nMug,200,Home,,9\nMug 2,200,home,,');
      expect((await as(seller, 'post', '/products/import').send({ products, show: true }).expect(201)).body).toEqual({ added: 3 });
      expect((await as(seller, 'get', '/categories').expect(200)).body.map((c: { name: string; products: number }) => [c.name, c.products])).toEqual([['Tops', 1], ['Home', 2]]);
      expect((await pub('get', '/products/t-shirt').expect(200)).body.variants).toMatchObject([{ name: 'M', price: 50000 }, { name: 'L', price: 55000 }]);

      const many = Array.from({ length: 31 }, (_, i) => ({ ...products[1], name: `Item ${i}`, category: `Group ${i}` }));
      await as(seller, 'post', '/products/import').send({ products: many }).expect(400);
      expect((await as(seller, 'get', '/products').expect(200)).body).toHaveLength(3);
      await as(rival, 'post', '/products/import', seller.shopId).send({ products }).expect(404);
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

  describe('pages', () => {
    const boutique = pageFromTemplate('boutique', 'home', 'en');

    it('shows buyers a page only after it is published', async () => {
      await newProduct();
      expect((await pub('get', '/pages/home').expect(200)).body).toEqual({ spec: null, images: {} });
      const fresh = (await as(seller, 'get', '/pages/home').expect(200)).body;
      expect(fresh).toMatchObject({ kind: 'home', hasDraft: false, publishedAt: null });
      expect(fresh.spec.sections.map((s: { type: string }) => s.type)).toEqual(['products']);

      await as(seller, 'put', '/pages/home/draft').send({ spec: boutique }).expect(200);
      expect((await as(seller, 'get', '/pages/home')).body).toMatchObject({ hasDraft: true, spec: boutique });
      expect((await pub('get', '/pages/home')).body.spec).toBeNull();
      expect((await pub('get', '')).body.theme.palette).toBe('bottle');

      await as(seller, 'post', '/pages/home/publish').send({ spec: boutique }).expect(201);
      expect((await as(seller, 'get', '/pages/home')).body.hasDraft).toBe(false);
      expect((await pub('get', '/pages/home')).body.spec).toEqual(boutique);
      expect((await pub('get', '')).body.theme.palette).toBe('plum');
    });

    it('keeps every published version and can go back to the standard page', async () => {
      const second = { ...boutique, sections: boutique.sections.slice(0, 2) };
      await as(seller, 'post', '/pages/home/publish').send({ spec: boutique }).expect(201);
      await as(seller, 'post', '/pages/home/publish').send({ spec: second }).expect(201);
      const versions = (await as(seller, 'get', '/pages/home/versions').expect(200)).body;
      expect(versions.map((v: { live: boolean }) => v.live)).toEqual([true, false]);
      const first = await as(seller, 'get', `/pages/home/versions/${versions[1].id}`).expect(200);
      expect(first.body.spec).toEqual(boutique);
      await as(seller, 'delete', '/pages/home').expect(200);
      expect((await pub('get', '/pages/home')).body.spec).toBeNull();
      expect((await as(seller, 'get', '/pages/home/versions')).body).toHaveLength(2);
    });

    it('gives a product its own page with its photos, and refuses one without an order form', async () => {
      const image = (await as(seller, 'post', '/media').attach('file', await photo(), 'a.jpg').expect(201)).body;
      const product = await newProduct();
      const launch = pageFromTemplate('launch', 'product', 'en');
      const spec = {
        ...launch,
        sections: launch.sections.map((s) => (s.type === 'gallery' ? { ...s, props: { ...s.props, imageIds: [image.id] } } : s)),
      };
      const noForm = { ...spec, sections: spec.sections.filter((s) => s.type !== 'order') };
      const refused = await as(seller, 'post', `/pages/${product.id}/publish`).send({ spec: noForm }).expect(400);
      expect(refused.body.message).toMatch(/order section/);
      await as(seller, 'post', `/pages/${product.id}/publish`).send({ spec }).expect(201);
      const shown = (await pub('get', '/pages/products/red-saree').expect(200)).body;
      expect(shown.spec).toEqual(spec);
      expect(shown.images[image.id].url).toBe(image.url);
      await as(seller, 'patch', `/products/${product.id}`).send({ status: 'draft' }).expect(200);
      expect((await pub('get', '/pages/products/red-saree')).body.spec).toBeNull();
      expect((await as(seller, 'get', `/pages/${product.id}`)).body.preview.product.name).toBe('Red Saree');
    });
  });

  it('offers a cart only when there are several products, and takes them in one order', async () => {
    const a = await newProduct({ stock: 5 });
    expect((await pub('get', '')).body.hasCart).toBe(false);
    const b = await newProduct({ name: 'Blue Saree', price: 100000, stock: 1 });
    expect((await pub('get', '')).body.hasCart).toBe(true);
    const items = [{ productId: a.id, quantity: 2 }, { productId: b.id, quantity: 1 }];
    const placed = await pub('post', '/orders').send(orderFor(a.id, { items })).expect(201);
    expect(placed.body).toMatchObject({ subtotal: 400000, total: 406000 });
    // One item short: nothing is taken for the others.
    const short = await pub('post', '/orders').send(orderFor(a.id, { items })).expect(409);
    expect(short.body).toMatchObject({ error: 'out_of_stock', product: 'Blue Saree', left: 0 });
    expect(await stockOf(a.id)).toBe(3);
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
    expect(settings.headers['access-control-allow-origin']).toBeUndefined();
    const own = await as(seller, 'get', '/settings').set('Origin', 'http://localhost:3000');
    expect(own.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });
});
