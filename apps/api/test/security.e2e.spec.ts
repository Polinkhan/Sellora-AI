import { mkdir, readdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { MediaService } from '../src/media/media.service';
import sharp from 'sharp';
import { ProductsService } from '../src/products/products.service';
import { MediaStorage, mediaDir } from '../src/media/storage';
import { scope } from '../src/prisma/shop-scope';
import { startApp, type Harness, type Seller } from './harness';

describe('Phase 1: database security, page settings and clean-up', () => {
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
  });
  afterAll(() => h.app.close());

  it('protects every table that belongs to a shop', async () => {
    const missed = await h.prisma.$queryRaw`
      SELECT c.table_name FROM information_schema.columns c JOIN pg_class t ON t.oid = format('public.%I', c.table_name)::regclass
      WHERE c.table_schema = 'public' AND c.column_name = 'shopId'
        AND NOT (t.relrowsecurity AND EXISTS (SELECT FROM pg_policies p WHERE p.tablename = c.table_name AND p.policyname = 'own_shop'))`;
    expect(missed).toEqual([]);
  });

  it('hides other shops from queries that forget to filter', async () => {
    await h.newProduct(seller);
    await h.newProduct(rival, { name: 'Secret' });
    const asSeller = <T>(run: () => Promise<T>) => scope.run({ shopId: seller.shopId }, async () => await run());
    const { prisma } = h;
    expect(await prisma.product.count()).toBe(2);
    expect((await asSeller(() => prisma.product.findMany())).map((p) => p.name)).toEqual(['Red Saree']);
    expect(await asSeller(() => prisma.shop.count())).toBe(1);
    expect(await asSeller(() => prisma.$queryRaw`SELECT name FROM products`)).toHaveLength(1);
    expect(await asSeller(() => prisma.$transaction((tx) => tx.product.count()))).toBe(1);
    expect(await asSeller(() => prisma.$transaction([prisma.product.count(), prisma.shop.count()]))).toEqual([1, 1]);
    expect(await asSeller(() => prisma.product.updateMany({ data: { price: 1 } }))).toEqual({ count: 1 });
    await expect(asSeller(() => prisma.customer.create({ data: { shopId: rival.shopId, name: 'X', phone: '01811111111' } }))).rejects.toThrow();
    await expect(asSeller(() => prisma.session.findMany())).rejects.toThrow();
    // The limit ends with the request.
    expect(await prisma.product.count()).toBe(2);
    expect(await prisma.product.count({ where: { price: 1 } })).toBe(1);
  });

  it('is switched on during reads, saves and uploads', async () => {
    const roles: string[] = [];
    const storage = h.app.get(MediaStorage);
    const products = h.app.get(ProductsService);
    const note = async () => {
      const [row] = await h.prisma.$queryRaw<{ role: string }[]>`SELECT current_user::text AS role`;
      roles.push(row!.role);
    };
    const list = products.list.bind(products);
    const create = products.create.bind(products);
    const put = storage.put.bind(storage);
    jest.spyOn(products, 'list').mockImplementation(async (...a) => (await note(), list(...a)));
    jest.spyOn(products, 'create').mockImplementation(async (...a) => (await note(), create(...a)));
    jest.spyOn(storage, 'put').mockImplementation(async (...a) => (await note(), put(...a)));
    await h.as(seller, 'get', '/products').expect(200);
    await h.newProduct(seller);
    const photo = await sharp({ create: { width: 20, height: 20, channels: 3, background: '#aaa' } }).png().toBuffer();
    await h.as(seller, 'post', '/media').attach('file', photo, 'photo.png').expect(201);
    jest.restoreAllMocks();
    expect(roles).toEqual(['sellora_shop', 'sellora_shop', 'sellora_shop', 'sellora_shop']);
  });

  it('keeps each request to its own shop when many run at once', async () => {
    await h.newProduct(seller, { name: 'Mine' });
    await h.newProduct(rival, { name: 'Theirs' });
    const answers = await Promise.all(Array.from({ length: 24 }, (_, i) => h.as(i % 2 ? seller : rival, 'get', '/products').expect(200)));
    answers.forEach((a, i) => expect(a.body.map((p: { name: string }) => p.name)).toEqual([i % 2 ? 'Mine' : 'Theirs']));
  });

  it('saves the shop’s footer, policy and pixel, and refuses links to elsewhere', async () => {
    const good = { about: 'Handmade', facebookUrl: 'https://www.facebook.com/rupkotha', pixelId: '123456789012345', returnPolicy: '3 days', advanceText: 'bKash 017' };
    await h.as(seller, 'patch', '/settings').send(good).expect(200);
    const shop = (await h.pub(seller, 'get', '').expect(200)).body;
    expect(shop).toMatchObject({ about: 'Handmade', pixelId: '123456789012345', returnPolicy: '3 days' });
    // Payment details are for the seller to send, not for the whole internet.
    expect(shop).not.toHaveProperty('advanceText');
    for (const bad of [{ facebookUrl: 'https://evil.com/facebook.com' }, { facebookUrl: 'javascript:alert(1)' }, { pixelId: "1');alert(1)//" }]) {
      await h.as(seller, 'patch', '/settings').send(bad).expect(400);
    }
  });

  it('deletes photos nothing uses, and keeps those in products, drafts and old versions', async () => {
    const add = async (key: string, days: number) => {
      const dir = join(mediaDir(), seller.shopId);
      await mkdir(dir, { recursive: true });
      await writeFile(join(dir, `${key}.jpg`), 'x');
      await writeFile(join(dir, `${key}_s.jpg`), 'x');
      const createdAt = new Date(Date.now() - days * 24 * 60 * 60_000);
      return h.prisma.media.create({ data: { shopId: seller.shopId, key: `${seller.shopId}/${key}`, width: 1, height: 1, createdAt } });
    };
    const [inProduct, inDraft, inVersion, , fresh] = [await add('a', 9), await add('b', 9), await add('c', 9), await add('d', 9), await add('e', 1)];
    await h.newProduct(seller, { imageIds: [inProduct.id] });
    const spec = (imageId: string) => ({
      version: 1,
      theme: null,
      sections: [{ id: 'p', type: 'products', variant: 'grid', props: {} }],
      seo: { title: 'Rupkotha', description: '', imageId },
    });
    await h.as(seller, 'post', '/pages/home/publish').send({ spec: spec(inVersion.id) }).expect(201);
    await h.as(seller, 'put', '/pages/home/draft').send({ spec: spec(inDraft.id) }).expect(200);
    expect((await h.pub(seller, 'get', '/pages/home').expect(200)).body).toMatchObject({ spec: { seo: { title: 'Rupkotha' } }, images: { [inVersion.id]: { width: 1 } } });

    expect(await h.app.get(MediaService).removeUnused()).toBe(1);
    const left = (await h.prisma.media.findMany()).map((m) => m.id);
    expect(left.sort()).toEqual([inProduct.id, inDraft.id, inVersion.id, fresh.id].sort());
    const files = await readdir(join(mediaDir(), seller.shopId));
    expect(files).not.toContain('d.jpg');
    expect(files).toHaveLength(8);
  });
});

describe('Security review', () => {
  let h: Awaited<ReturnType<typeof startApp>>;
  beforeAll(async () => {
    h = await startApp();
    await h.reset();
  });
  afterAll(() => h.app.close());

  it('refuses changes that a page on another site makes with the seller’s session', async () => {
    const seller = await h.newSeller('01711111111', 'rupkotha');
    const change = (origin: string) => h.as(seller, 'post', '/products').set('Origin', origin).send({ name: 'Saree', price: 1000 });
    expect((await change('http://rupkotha.localhost:3001').expect(403)).body.error).toBe('wrong_site');
    await change('http://localhost:3000').expect(201);
    // Buyers have no session, and order from any shop address.
    await h.pub(seller, 'get', '').set('Origin', 'https://www.rupkotha.com').expect(200);
  });

  it('sends headers that keep browsers careful', async () => {
    const res = await h.http().get('/v1/health');
    expect(res.headers).toMatchObject({ 'x-content-type-options': 'nosniff', 'content-security-policy': expect.stringContaining("frame-ancestors 'none'") });
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('limits login codes per phone and day, and signs out everywhere', async () => {
    const phone = '01755555555';
    const cookies = [await h.signIn(phone), await h.signIn(phone)];
    await h.http().post('/v1/auth/logout-everywhere').set('Cookie', cookies[0]!).expect(204);
    for (const c of cookies) await h.http().get('/v1/auth/me').set('Cookie', c).expect(401);
    const old = new Date(Date.now() - 60 * 60_000);
    await h.prisma.otpCode.createMany({ data: Array.from({ length: 10 }, () => ({ phone, codeHash: 'x', expiresAt: old, createdAt: old })) });
    await h.http().post('/v1/auth/otp/request').send({ phone }).expect(429);
  });

  it('asks Turnstile before sending a code, once it is on', async () => {
    const env = await import('../src/config');
    const { HumanCheck } = await import('../src/auth/human');
    const spy = jest.spyOn(env, 'config').mockReturnValue({ ...env.config(), TURNSTILE_SECRET_KEY: 'secret' });
    const real = global.fetch;
    let answer: () => Response = () => new Response('{"success":true}');
    global.fetch = (async () => answer()) as typeof fetch;
    try {
      const check = new HumanCheck();
      await expect(check.require('', '1.1.1.1')).rejects.toThrow();
      await check.require('token', '1.1.1.1');
      answer = () => new Response('{"success":false}');
      await expect(check.require('token', '1.1.1.1')).rejects.toThrow();
      answer = () => new Response('', { status: 503 });
      await check.require('token', '1.1.1.1');
    } finally {
      global.fetch = real;
      spy.mockRestore();
    }
  });
});
