import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { HumanCheck } from '../src/auth/human';
import { CleanupService } from '../src/checks/cleanup.service';
import { configureApp } from '../src/bootstrap';
import { ORDER_CODES_PER_SHOP_DAY, SESSION_COOKIE } from '../src/config';
import { PrismaService } from '../src/prisma/prisma.service';
import { ConsoleSmsProvider } from '../src/sms/sms';

type Method = 'get' | 'post' | 'patch' | 'delete';
type Seller = { cookie: string; shopId: string; subdomain: string };

const BUYER = '01811111111';

describe('Phase 1: order checks and incomplete orders', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sms: ConsoleSmsProvider;
  let seller: Seller;
  let rival: Seller;
  let productId: string;
  let keys = 0;

  const lastCode = () => /(\d{6})/.exec(sms.sent.at(-1)?.text ?? '')?.[1] ?? '';
  const otherThan = (code: string) => (code === '111111' ? '222222' : '111111');

  async function newSeller(phone: string, subdomain: string): Promise<Seller> {
    await app.get(AuthService).requestOtp({ phone });
    const { token } = await app.get(AuthService).verifyOtp({ phone }, lastCode(), 'test');
    const cookie = `${SESSION_COOKIE}=${token}`;
    const shop = await request(app.getHttpServer())
      .post('/v1/shops')
      .set('Cookie', cookie)
      .send({ name: subdomain, subdomain, category: 'clothing', sellerType: 'new' })
      .expect(201);
    return { cookie, shopId: shop.body.id, subdomain };
  }

  const as = (who: Seller, method: Method, path: string, shopId = who.shopId) =>
    request(app.getHttpServer())[method](`/v1/shops/${shopId}${path}`).set('Cookie', who.cookie);
  const pub = (path: string, who = seller) => request(app.getHttpServer()).post(`/v1/public/shops/${who.subdomain}${path}`);

  const addProduct = async (who: Seller, data: object = {}) =>
    (await as(who, 'post', '/products').send({ name: 'Red Saree', price: 150000, status: 'active', ...data }).expect(201))
      .body.id as string;

  const order = (extra: object = {}, quantity = 1, id = productId) => ({
    name: 'Nadia Islam',
    phone: BUYER,
    address: 'House 12, Road 5',
    area: 'Dhanmondi',
    district: 'dhaka-city',
    items: [{ productId: id, quantity }],
    idempotencyKey: `check-key-000000-${++keys}`,
    elapsedMs: 40_000,
    ...extra,
  });

  const rules = (data: object) => as(seller, 'patch', '/checks').send(data).expect(200);
  const newest = async (who = seller) => (await as(who, 'get', '/orders').expect(200)).body.orders[0];
  const finish = async (who: Seller, id: string, last: 'delivered' | 'returned') => {
    for (const status of ['confirmed', 'packed', 'shipped', last]) {
      await as(who, 'post', `/orders/${id}/status`).send({ status }).expect(200);
    }
  };
  /** Moves the buyer's last keystroke into the past, as if they had left. */
  const leave = (minutes = 11) =>
    prisma.incompleteOrder.updateMany({ data: { updatedAt: new Date(Date.now() - minutes * 60_000) } });

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(ThrottlerStorage)
      .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
      .compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);
    sms = app.get(ConsoleSmsProvider);
  });

  beforeEach(async () => {
    await prisma.shop.deleteMany();
    await prisma.otpCode.deleteMany();
    await prisma.user.deleteMany();
    await prisma.deliveryHistory.deleteMany();
    seller = await newSeller('01711111111', 'rupkotha');
    rival = await newSeller('01722222222', 'rival-shop');
    productId = await addProduct(seller, { stock: 50 });
    sms.sent.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  describe('risk', () => {
    it('leaves a normal order alone and marks suspicious ones for a call', async () => {
      await pub('/orders').send(order()).expect(201);
      expect(await newest()).toMatchObject({ riskLevel: 'low', riskFlags: [], phoneVerified: false });

      await pub('/orders').send(order({ phone: '01811111112', elapsedMs: 500 })).expect(201);
      expect(await newest()).toMatchObject({ riskLevel: 'medium', riskFlags: ['rushed'] });
      await pub('/orders').send(order({ phone: '01811111113', extra: 'http://spam.example' })).expect(201);
      expect(await newest()).toMatchObject({ riskLevel: 'high', riskFlags: ['bot'] });

      const list = await as(seller, 'get', '/orders?check=1').expect(200);
      expect(list.body).toMatchObject({ total: 2, toCheck: 2, counts: { new: 3 } });
      expect((await as(seller, 'get', '/overview').expect(200)).body.toCheck).toBe(2);
    });

    it('takes an order that failed the robot check, and tells the seller', async () => {
      const page = async () => (await request(app.getHttpServer()).get('/v1/public/shops/rupkotha').expect(200)).body.checksBuyers;
      expect(await page()).toBe(false);
      const env = await import('../src/config');
      const spy = jest.spyOn(env, 'config').mockReturnValue({ ...env.config(), TURNSTILE_SECRET_KEY: 'secret' });
      const passes = jest.spyOn(app.get(HumanCheck), 'passes').mockImplementation(async (token) => token === 'good');
      try {
        expect(await page()).toBe(true);
        await pub('/orders').send(order({ human: 'good' })).expect(201);
        expect(await newest()).toMatchObject({ riskLevel: 'low', riskFlags: [] });
        for (const human of ['', 'used']) {
          await pub('/orders').send(order({ phone: `0181111112${human.length}`, human })).expect(201);
          expect(await newest()).toMatchObject({ riskLevel: 'medium', riskFlags: ['unchecked'] });
        }
        // Our keys don't work on a shop's own domain, so nothing is held against its buyers.
        await prisma.shop.update({ where: { id: seller.shopId }, data: { host: 'rupkotha.example' } });
        expect(await page()).toBe(false);
        await pub('/orders').send(order({ phone: '01811111130' })).expect(201);
        expect(await newest()).toMatchObject({ riskLevel: 'low', riskFlags: [] });
      } finally {
        spy.mockRestore();
        passes.mockRestore();
      }
    });

    it('never tells the buyer that an order looks risky', async () => {
      const placed = await pub('/orders').send(order({ extra: 'spam' })).expect(201);
      expect(Object.keys(placed.body).sort()).toEqual(['deliveryCharge', 'discount', 'number', 'subtotal', 'total']);
    });

    it('shares only a success rate between shops', async () => {
      const theirs = await addProduct(rival);
      for (const end of ['returned', 'returned', 'delivered', 'returned'] as const) {
        await pub('/orders', rival).send(order({}, 1, theirs)).expect(201);
        await finish(rival, (await newest(rival)).id, end);
      }
      await pub('/orders').send(order()).expect(201);
      const mine = await newest();
      expect(mine).toMatchObject({ riskLevel: 'high', riskFlags: ['refused_elsewhere'] });
      const detail = (await as(seller, 'get', `/orders/${mine.id}`).expect(200)).body;
      expect(detail).toMatchObject({ successRate: 33, customer: { otherOrders: 0, returned: 0 } });
      expect(JSON.stringify(detail)).not.toContain(rival.shopId);

      const [row] = await prisma.deliveryHistory.findMany();
      expect(row).toMatchObject({ delivered: 1, returned: 2 }); // One shop counts at most twice.
      expect(JSON.stringify(row)).not.toContain(BUYER.slice(1));
    });
  });

  describe('rules', () => {
    it('refuses or holds orders on the blocklist', async () => {
      await as(seller, 'post', '/checks/blocklist').send({ kind: 'phone', value: '+880 1811-111111' }).expect(201);
      const refused = await pub('/orders').send(order()).expect(403);
      expect(refused.body.error).toBe('refused');
      expect(JSON.stringify(refused.body)).not.toMatch(/block/i);

      await rules({ blockAction: 'hold' });
      await pub('/orders').send(order()).expect(201);
      expect(await newest()).toMatchObject({ riskLevel: 'high', riskFlags: ['blocked'] });

      const { blocklist } = (await as(seller, 'get', '/checks').expect(200)).body;
      expect(blocklist).toHaveLength(1);
      await as(seller, 'delete', `/checks/blocklist/${blocklist[0].id}`).expect(200);
      await as(seller, 'delete', `/checks/blocklist/${blocklist[0].id}`).expect(404);
      await as(seller, 'post', '/checks/blocklist').send({ kind: 'phone', value: '123' }).expect(400);
    });

    it('limits the items in one storefront order but not in a manual one', async () => {
      await rules({ maxPerOrder: 2 });
      const over = await pub('/orders').send(order({}, 3)).expect(400);
      expect(over.body).toMatchObject({ error: 'order_limit', limit: 2 });
      await pub('/orders').send(order({}, 2)).expect(201);
      await as(seller, 'post', '/orders').send(order({}, 3)).expect(201);
      const shown = await request(app.getHttpServer()).get('/v1/public/shops/rupkotha/products/red-saree').expect(200);
      expect(shown.body.maxQuantity).toBe(2);
    });
  });

  describe('phone codes', () => {
    it('asks for a code, takes no stock until it is right, and uses it once', async () => {
      await rules({ verifyMode: 'all' });
      const input = order({}, 2);
      const asked = await pub('/orders').send(input).expect(409);
      expect(asked.body.error).toBe('verify_phone');
      expect(JSON.stringify(asked.body)).not.toContain(lastCode());
      expect(sms.sent).toHaveLength(1);
      expect(sms.sent[0]?.to).toBe(BUYER);
      expect(await prisma.order.count()).toBe(0);
      expect((await prisma.product.findUniqueOrThrow({ where: { id: productId } })).stock).toBe(50);

      const code = lastCode();
      const wrong = await pub('/orders').send({ ...input, code: otherThan(code) }).expect(400);
      expect(wrong.body.error).toBe('wrong_code');
      const placed = await pub('/orders').send({ ...input, code }).expect(201);
      expect(await newest()).toMatchObject({ number: placed.body.number, phoneVerified: true });
      // Tapping twice returns the same order; a new order needs a new code.
      expect((await pub('/orders').send({ ...input, code }).expect(201)).body.number).toBe(placed.body.number);
      await pub('/orders').send(order({ code })).expect(400);
      expect(await prisma.order.count()).toBe(1);
    });

    it('asks only for risky or large orders in "risky" mode', async () => {
      await rules({ verifyMode: 'risky', verifyAbove: 400000 });
      await pub('/orders').send(order()).expect(201);
      expect(sms.sent).toHaveLength(0);
      await pub('/orders').send(order({ phone: '01811111112' }, 3)).expect(409);
      await pub('/orders').send(order({ phone: '01811111113', elapsedMs: 100 })).expect(409);
      expect(sms.sent).toHaveLength(2);
    });

    it('never accepts an order code for signing in, or a code from another shop', async () => {
      await rules({ verifyMode: 'all' });
      await pub('/orders').send(order()).expect(409);
      const code = lastCode();
      await request(app.getHttpServer()).post('/v1/auth/otp/verify').send({ phone: BUYER, code }).expect(401);

      await as(rival, 'patch', '/checks').send({ verifyMode: 'all' }).expect(200);
      const theirs = await addProduct(rival);
      await pub('/orders', rival).send(order({ code }, 1, theirs)).expect(400);

      await app.get(AuthService).requestOtp({ phone: BUYER });
      await pub('/orders').send(order({ code: lastCode() })).expect(400);
    });

    it('allows 5 guesses, even when they arrive together', async () => {
      await rules({ verifyMode: 'all' });
      const input = order();
      await pub('/orders').send(input).expect(409);
      const code = lastCode();
      await Promise.all(
        Array.from({ length: 12 }, () => pub('/orders').send({ ...input, code: otherThan(code) }).expect(400)),
      );
      expect((await prisma.otpCode.findFirstOrThrow({ where: { purpose: 'order' } })).attempts).toBe(5);
      await pub('/orders').send({ ...input, code }).expect(400);
    });

    it('stops sending after 3 codes, and lets orders through unverified past the daily limit', async () => {
      await rules({ verifyMode: 'all' });
      for (let i = 0; i < 3; i++) await pub('/orders').send(order()).expect(409);
      await pub('/orders').send(order()).expect(429);
      expect(sms.sent).toHaveLength(3);

      await prisma.otpCode.createMany({
        data: Array.from({ length: ORDER_CODES_PER_SHOP_DAY }, (_, i) => ({
          phone: `019${String(i).padStart(8, '0')}`,
          purpose: 'order' as const,
          shopId: seller.shopId,
          codeHash: 'x',
          expiresAt: new Date(),
        })),
      });
      await pub('/orders').send(order({ phone: '01811111119' })).expect(201);
      expect(await newest()).toMatchObject({ phoneVerified: false });
    });
  });

  describe('incomplete orders', () => {
    const typed = (extra: object = {}) => ({ phone: BUYER, name: 'Nadia', items: [{ productId, quantity: 2 }], ...extra });

    it('lists a buyer who left, until they order', async () => {
      await pub('/incomplete').send(typed({ name: '' })).expect(204);
      await pub('/incomplete').send(typed()).expect(204);
      expect((await as(seller, 'get', '/incomplete').expect(200)).body).toEqual([]);
      await leave();
      const [row] = (await as(seller, 'get', '/incomplete').expect(200)).body;
      expect(row).toMatchObject({
        phone: BUYER,
        name: 'Nadia',
        calledAt: null,
        items: [{ name: 'Red Saree', unitPrice: 150000, quantity: 2 }],
      });
      expect((await as(seller, 'get', '/overview').expect(200)).body.incomplete).toBe(1);

      const called = await as(seller, 'patch', `/incomplete/${row.id}`).send({ called: true }).expect(200);
      expect(called.body.calledAt).not.toBeNull();
      expect(called.body.lastSeenAt).toBe(row.lastSeenAt);
      expect((await as(seller, 'get', '/overview').expect(200)).body.incomplete).toBe(0);

      await pub('/orders').send(order()).expect(201);
      await pub('/incomplete').send(typed()).expect(204);
      expect(await prisma.incompleteOrder.count()).toBe(0);
    });

    it('saves nothing when switched off, blocked or made up, and forgets after 30 days', async () => {
      await pub('/incomplete').send(typed({ items: [{ productId: 'made-up', quantity: 1 }] })).expect(204);
      await as(seller, 'post', '/checks/blocklist').send({ kind: 'phone', value: '01811111112' }).expect(201);
      await pub('/incomplete').send(typed({ phone: '01811111112' })).expect(204);
      await rules({ saveIncomplete: false });
      await pub('/incomplete').send(typed()).expect(204);
      expect(await prisma.incompleteOrder.count()).toBe(0);

      await rules({ saveIncomplete: true });
      await pub('/incomplete').send(typed()).expect(204);
      await leave(31 * 24 * 60);
      expect((await as(seller, 'get', '/incomplete').expect(200)).body).toEqual([]);
      await prisma.otpCode.updateMany({ data: { createdAt: new Date(Date.now() - 3 * 24 * 60 * 60_000) } });
      await app.get(AuthService).requestOtp({ phone: '01811111114' });
      await pub('/incomplete').send(typed({ phone: '01811111113' })).expect(204);
      // Runs by itself every hour, so a shop with no visitors forgets too.
      await app.get(CleanupService).run();
      expect(await prisma.incompleteOrder.findMany({ select: { phone: true } })).toEqual([{ phone: '01811111113' }]);
      expect(await prisma.otpCode.findMany({ select: { phone: true } })).toEqual([{ phone: '01811111114' }]);
    });
  });

  it('keeps checks and incomplete orders inside the shop, and settings away from order handlers', async () => {
    await as(seller, 'post', '/checks/blocklist').send({ kind: 'area', value: 'Mirpur' }).expect(201);
    await pub('/incomplete').send({ phone: BUYER, items: [{ productId, quantity: 1 }] }).expect(204);
    await leave();
    const { id } = await prisma.incompleteOrder.findFirstOrThrow();
    const block = await prisma.block.findFirstOrThrow();

    const routes: [Method, string, object?][] = [
      ['get', '/checks'],
      ['patch', '/checks', { verifyMode: 'all' }],
      ['post', '/checks/blocklist', { kind: 'area', value: 'Uttara' }],
      ['delete', `/checks/blocklist/${block.id}`],
      ['get', '/incomplete'],
      ['get', `/incomplete/${id}`],
      ['patch', `/incomplete/${id}`, { called: true }],
      ['delete', `/incomplete/${id}`],
    ];
    for (const [method, path, body] of routes) {
      const theirs = await as(rival, method, path, seller.shopId).send(body);
      expect([method, path, theirs.status]).toEqual([method, path, 404]);
      const signedOut = await request(app.getHttpServer())[method](`/v1/shops/${seller.shopId}${path}`).send(body);
      expect([method, path, signedOut.status]).toEqual([method, path, 401]);
    }
    // The right id under the rival's own shop finds nothing either.
    await as(rival, 'get', `/incomplete/${id}`).expect(404);
    await as(rival, 'delete', `/incomplete/${id}`).expect(204);
    await as(rival, 'delete', `/checks/blocklist/${block.id}`).expect(404);
    expect(await prisma.incompleteOrder.count()).toBe(1);
    expect(await prisma.block.count()).toBe(1);

    await prisma.shopMember.updateMany({ where: { shopId: seller.shopId }, data: { role: 'order_handler' } });
    await as(seller, 'get', '/checks').expect(403);
    await as(seller, 'get', '/incomplete').expect(200);
  });
});
