import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import sharp from 'sharp';
import { mediaDir } from '../src/media/storage';
import { AlphaSmsProvider } from '../src/sms/alpha';
import * as env from '../src/config';
import { JobsService } from '../src/jobs/jobs.service';
import { startApp, type Seller } from './harness';

describe('Phase 4: closing shops', () => {
  let h: Awaited<ReturnType<typeof startApp>>;
  let seller: Seller;
  const past = () => new Date(Date.now() - 60_000);
  const sweep = () => h.app.get(JobsService).run('shops.delete');
  const photo = () => sharp({ create: { width: 400, height: 400, channels: 3, background: '#a33' } }).jpeg().toBuffer();

  beforeAll(async () => {
    h = await startApp();
  });
  beforeEach(async () => {
    await h.reset();
    seller = await h.newSeller('01711111111', 'rupkotha');
  });
  afterAll(async () => {
    await h.reset();
    await h.app.close();
  });

  it('closes a shop, keeps it readable, and opens it again', async () => {
    const product = await h.newProduct(seller);
    await h.as(seller, 'post', '/close').send({ name: 'something else' }).expect(400);
    await h.as(seller, 'post', '/close').send({ name: 'rupkotha' }).expect(200);
    expect(h.sms.sent.at(-1)).toMatchObject({ to: '01711111111', text: expect.stringContaining('will be deleted on') });

    await h.pub(seller, 'get', '').expect(404);
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(404);
    await h.as(seller, 'get', '/orders').expect(200);
    const refused = await h.as(seller, 'post', '/products').send({ name: 'New', price: 100 }).expect(403);
    expect(refused.body.error).toBe('closed');
    await h.as(seller, 'post', '/close').send({ name: 'rupkotha' }).expect(409);

    await sweep();
    await h.as(seller, 'post', '/reopen').expect(200);
    await h.pub(seller, 'get', '').expect(200);
    const mine = await h.http().get('/v1/shops/mine').set('Cookie', seller.cookie).expect(200);
    expect(mine.body[0].deleteAt).toBeNull();
  });

  it('lets only the owner close a shop', async () => {
    const rival = await h.newSeller('01722222222', 'rival');
    await h.expectPrivate(seller, rival, [
      ['post', '/close', { name: 'rupkotha' }],
      ['post', '/reopen'],
      ['get', '/export/all'],
    ]);
    const cookie = await h.signIn('01733333333');
    const helper = await h.prisma.user.findUniqueOrThrow({ where: { phone: '01733333333' } });
    await h.prisma.shopMember.create({ data: { shopId: seller.shopId, userId: helper.id, role: 'manager' } });
    await h.http().post(`/v1/shops/${seller.shopId}/close`).set('Cookie', cookie).send({ name: 'rupkotha' }).expect(403);
  });

  it('deletes everything after 30 days, and keeps only the payments', async () => {
    const product = await h.newProduct(seller);
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(201);
    const uploaded = await h.as(seller, 'post', '/media').attach('file', await photo(), 'a.jpg').expect(201);
    const { key } = await h.prisma.media.findUniqueOrThrow({ where: { id: uploaded.body.id } });
    const file = resolve(mediaDir(), `${key}.jpg`);
    expect(existsSync(file)).toBe(true);
    const owner = await h.prisma.user.findUniqueOrThrow({ where: { phone: '01711111111' } });
    const helper = await h.prisma.user.create({ data: { phone: '01733333333' } });
    const rival = await h.newSeller('01722222222', 'rival');
    const busy = await h.prisma.user.create({ data: { phone: '01744444444' } });
    await h.prisma.shopMember.createMany({ data: [{ shopId: seller.shopId, userId: helper.id, role: 'manager' }, { shopId: seller.shopId, userId: busy.id, role: 'manager' }, { shopId: rival.shopId, userId: busy.id, role: 'manager' }] });
    await h.prisma.payment.create({ data: { shopId: seller.shopId, kind: 'credits', status: 'paid', amount: 29900, quantity: 100, createdById: owner.id, paidAt: new Date() } });

    await h.as(seller, 'post', '/close').send({ name: 'rupkotha' }).expect(200);
    await sweep();
    expect(await h.prisma.shop.count({ where: { id: seller.shopId } })).toBe(1);
    await h.prisma.shop.update({ where: { id: seller.shopId }, data: { deleteAt: past() } });
    await sweep();

    expect(await h.prisma.shop.count()).toBe(1);
    // Every table with a shopId is empty for this shop, whichever tables are added later.
    const tables = await h.prisma.$queryRaw<{ name: string }[]>`SELECT table_name AS name FROM information_schema.columns WHERE table_schema = 'public' AND column_name = 'shopId'`;
    expect(tables.length).toBeGreaterThan(20);
    for (const { name } of tables) {
      const [row] = await h.prisma.$queryRawUnsafe<{ n: number }[]>(`SELECT count(*)::int AS n FROM "${name}" WHERE "shopId" = $1`, seller.shopId);
      expect([name, row!.n]).toEqual([name, 0]);
    }
    expect(existsSync(file)).toBe(false);
    expect((await h.prisma.user.findMany({ select: { phone: true }, orderBy: { phone: 'asc' } })).map((u) => u.phone)).toEqual(['01722222222', '01744444444']);
    expect(await h.prisma.payment.findMany()).toMatchObject([{ shopId: null, shopName: 'rupkotha', amount: 29900 }]);
  });

  it('hands a paid plan to the other shop it covers', async () => {
    await h.setPlan(seller, 'growth');
    const second = await h.http().post('/v1/shops').set('Cookie', seller.cookie).send({ name: 'Second', subdomain: 'second', category: 'food', sellerType: 'existing' }).expect(201);
    const before = await h.prisma.creditGrant.aggregate({ _sum: { remaining: true } });
    await h.as(seller, 'post', '/close').send({ name: 'rupkotha' }).expect(200);
    await h.prisma.shop.update({ where: { id: seller.shopId }, data: { deleteAt: past(), smsExtra: 50 } });
    await sweep();
    expect(await h.prisma.subscription.findMany()).toMatchObject([{ shopId: second.body.id, parentId: null, plan: 'growth', status: 'active' }]);
    expect(await h.prisma.shop.findMany()).toMatchObject([{ smsExtra: 50 }]);
    expect(await h.prisma.creditGrant.aggregate({ where: { shopId: second.body.id }, _sum: { remaining: true } })).toEqual(before);
    expect(await h.prisma.user.count()).toBe(1);
  });

  it('deletes the account of a helper, but not of an owner', async () => {
    await h.http().delete('/v1/auth/me').set('Cookie', seller.cookie).expect(409);
    const cookie = await h.signIn('01733333333');
    await h.http().delete('/v1/auth/me').set('Cookie', cookie).expect(204);
    await h.http().get('/v1/auth/me').set('Cookie', cookie).expect(401);
    expect(await h.prisma.user.count()).toBe(1);
  });

  it('downloads everything as one file, without secrets', async () => {
    const product = await h.newProduct(seller);
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(201);
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id, { phone: '01822222222' })).expect(201);
    const res = await h.as(seller, 'get', '/export/all').expect(200);
    expect(res.body).toMatchObject({ shop: { name: 'rupkotha' }, products: [{ name: 'Red Saree' }], customers: [{}, {}], orders: [{ items: [{}] }, { items: [{}] }], messages: [], posts: [] });
    expect(JSON.stringify(res.body)).not.toMatch(/credentials|codeHash|tokenHash/);
  });

  it('sends codes through Alpha SMS, and says so when that fails', async () => {
    const calls: { url: string; body: string }[] = [];
    let answer: object = { error: 0, msg: 'Request successfully submitted', data: { request_id: 1 } };
    const real = global.fetch;
    const spy = jest.spyOn(env, 'config').mockReturnValue({ ...env.config(), SMS_API_KEY: 'test-key', SMS_SENDER_ID: 'Sellora' });
    global.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, body: String(init.body) });
      return new Response(JSON.stringify(answer));
    }) as typeof fetch;
    try {
      const alpha = new AlphaSmsProvider();
      await alpha.send('01711111111', 'Code 123');
      expect(calls).toEqual([{ url: 'https://api.sms.net.bd/sendsms', body: 'api_key=test-key&to=8801711111111&msg=Code+123&sender_id=Sellora' }]);
      answer = { error: 417, msg: 'Insufficient balance' };
      await expect(alpha.send('01711111111', 'Code 123')).rejects.toThrow('Insufficient balance');
    } finally {
      global.fetch = real;
      spy.mockRestore();
    }
    jest.spyOn(h.sms, 'send').mockRejectedValueOnce(new (await import('../src/common/outside')).OutsideError('refused', 'no'));
    await h.http().post('/v1/auth/otp/request').send({ phone: '01799999999' }).expect(503);
  });
});
