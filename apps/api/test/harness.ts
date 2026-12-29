import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { ThrottlerStorage } from '@nestjs/throttler';
import type { Plan } from '@sellora/shared';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { configureApp } from '../src/bootstrap';
import { SESSION_COOKIE } from '../src/config';
import { ConsoleEmailProvider } from '../src/email/email';
import { PrismaService } from '../src/prisma/prisma.service';
import { ConsoleSmsProvider } from '../src/sms/sms';

export type Method = 'get' | 'post' | 'patch' | 'put' | 'delete';
export type Seller = { cookie: string; shopId: string; subdomain: string };
export type Route = [Method, string, object?];

/** Starts the whole API on the test database, with helpers to act as sellers and buyers. */
export async function startApp() {
  const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
    // Rate limits would trip on the number of requests these tests make.
    .overrideProvider(ThrottlerStorage)
    .useValue({ increment: async () => ({ totalHits: 0, timeToExpire: 0, isBlocked: false, timeToBlockExpire: 0 }) })
    .compile();
  const app: INestApplication = configureApp(moduleRef.createNestApplication({ rawBody: true }));
  await app.init();
  const prisma = app.get(PrismaService);
  const sms = app.get(ConsoleSmsProvider);
  const email = app.get(ConsoleEmailProvider);
  const http = () => request(app.getHttpServer());
  let keys = 0;

  async function signIn(phone: string): Promise<string> {
    await app.get(AuthService).requestOtp({ phone });
    const code = /(\d{6})/.exec(sms.sent.at(-1)?.text ?? '')?.[1] ?? '';
    const { token } = await app.get(AuthService).verifyOtp({ phone }, code, 'test');
    return `${SESSION_COOKIE}=${token}`;
  }

  async function newSeller(phone: string, subdomain: string): Promise<Seller> {
    const cookie = await signIn(phone);
    const shop = await http()
      .post('/v1/shops')
      .set('Cookie', cookie)
      .send({ name: subdomain, subdomain, category: 'clothing', sellerType: 'new' })
      .expect(201);
    return { cookie, shopId: shop.body.id, subdomain };
  }

  const as = (who: Seller, method: Method, path: string, shopId = who.shopId) =>
    http()[method](`/v1/shops/${shopId}${path}`).set('Cookie', who.cookie);

  const pub = (who: Seller, method: 'get' | 'post', path: string) => http()[method](`/v1/public/shops/${who.subdomain}${path}`);

  return {
    app,
    prisma,
    sms,
    email,
    http,
    signIn,
    newSeller,
    as,
    pub,
    reset: async () => {
      await prisma.shop.deleteMany();
      await prisma.payment.deleteMany();
      await prisma.otpCode.deleteMany();
      await prisma.user.deleteMany();
      await prisma.deliveryHistory.deleteMany();
      await prisma.webhookEvent.deleteMany();
      await prisma.auditLog.deleteMany();
      sms.sent.length = 0;
      email.sent.length = 0;
    },
    setPlan: (who: Seller, plan: Plan) => prisma.subscription.update({ where: { shopId: who.shopId }, data: { plan, status: 'active' } }),
    newProduct: async (who: Seller, data: object = {}) =>
      (await as(who, 'post', '/products').send({ name: 'Red Saree', price: 150000, status: 'active', ...data }).expect(201)).body,
    orderFor: (productId: string, extra: object = {}, quantity = 1) => ({
      name: 'Nadia Islam',
      phone: '01811111111',
      address: 'House 12, Road 5',
      area: 'Dhanmondi',
      district: 'dhaka-city',
      items: [{ productId, quantity }],
      idempotencyKey: `test-key-000000-${++keys}`,
      ...extra,
    }),
    /** Every route must hide the seller's shop from a rival and from someone signed out. */
    expectPrivate: async (owner: Seller, rival: Seller, routes: Route[]) => {
      for (const [method, path, body] of routes) {
        const theirs = await as(rival, method, path, owner.shopId).send(body);
        expect([method, path, theirs.status]).toEqual([method, path, 404]);
        const signedOut = await http()[method](`/v1/shops/${owner.shopId}${path}`).send(body);
        expect([method, path, signedOut.status]).toEqual([method, path, 401]);
      }
    },
    /** Takes an order through its steps. */
    advance: async (who: Seller, id: string, ...steps: string[]) => {
      for (const status of steps) await as(who, 'post', `/orders/${id}/status`).send({ status }).expect(200);
    },
  };
}
export type Harness = Awaited<ReturnType<typeof startApp>>;
