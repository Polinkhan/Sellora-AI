import 'reflect-metadata';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { AuthService } from '../src/auth/auth.service';
import { configureApp } from '../src/bootstrap';
import { PrismaService } from '../src/prisma/prisma.service';
import { ConsoleSmsProvider } from '../src/sms/sms';

const PHONE = '01712345678';

describe('Phase 0 gate: a new seller signs up and gets a live subdomain', () => {
  let app: INestApplication;
  let prisma: PrismaService;
  let sms: ConsoleSmsProvider;

  const lastCode = () => /(\d{6})/.exec(sms.sent.at(-1)?.text ?? '')?.[1] ?? '';

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
    prisma = app.get(PrismaService);
    sms = app.get(ConsoleSmsProvider);
  });

  beforeEach(async () => {
    await prisma.$transaction([
      prisma.auditLog.deleteMany(),
      prisma.creditLedger.deleteMany(),
      prisma.subscription.deleteMany(),
      prisma.shopMember.deleteMany(),
      prisma.shop.deleteMany(),
      prisma.session.deleteMany(),
      prisma.otpCode.deleteMany(),
      prisma.user.deleteMany(),
    ]);
    sms.sent.length = 0;
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects a phone number that is not Bangladeshi', async () => {
    const res = await request(app.getHttpServer()).post('/v1/auth/otp/request').send({ phone: '12345' });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('invalid_input');
  });

  it('runs the whole sign-up flow', async () => {
    const http = request.agent(app.getHttpServer());

    await http.post('/v1/auth/otp/request').send({ phone: '+880 1712-345678' }).expect(200);
    expect(sms.sent).toHaveLength(1);
    expect(sms.sent[0]?.to).toBe(PHONE);

    await http.post('/v1/auth/otp/verify').send({ phone: PHONE, code: '000000' }).expect(401);

    const verified = await http.post('/v1/auth/otp/verify').send({ phone: PHONE, code: lastCode() }).expect(200);
    expect(verified.body.isNewUser).toBe(true);
    expect(verified.headers['set-cookie']?.[0]).toMatch(/sellora_session=.+HttpOnly/i);

    // The same code cannot be used twice.
    await request(app.getHttpServer()).post('/v1/auth/otp/verify').send({ phone: PHONE, code: lastCode() }).expect(401);

    const free = await http.get('/v1/shops/availability').query({ subdomain: 'Rupkotha' }).expect(200);
    expect(free.body).toEqual({ subdomain: 'rupkotha', available: true });

    const reserved = await http.get('/v1/shops/availability').query({ subdomain: 'admin' }).expect(200);
    expect(reserved.body.available).toBe(false);

    const created = await http
      .post('/v1/shops')
      .send({ name: 'Rupkotha', subdomain: 'rupkotha', category: 'clothing', sellerType: 'new' })
      .expect(201);
    expect(created.body.subscription.status).toBe('trial');

    const mine = await http.get('/v1/shops/mine').expect(200);
    expect(mine.body).toHaveLength(1);
    expect(mine.body[0]).toMatchObject({ subdomain: 'rupkotha', role: 'owner', plan: 'starter', credits: 30 });

    const taken = await http.get('/v1/shops/availability').query({ subdomain: 'rupkotha' }).expect(200);
    expect(taken.body.available).toBe(false);

    const storefront = await request(app.getHttpServer()).get('/v1/public/shops/rupkotha').expect(200);
    expect(storefront.body).toEqual({
      name: 'Rupkotha',
      subdomain: 'rupkotha',
      url: 'http://rupkotha.localhost:3001',
      category: 'clothing',
      language: 'en',
      contactPhone: null,
      delivery: { deliveryInside: 6000, deliveryOutside: 12000, freeDeliveryMin: null },
      theme: { palette: 'bottle', font: 'modern', corners: 'soft' },
      hasCart: false,
      categories: [],
      savesIncomplete: true,
      messagesBuyers: false,
      asksOffers: false,
      checksBuyers: false,
      hasPromo: false,
      about: '',
      address: '',
      facebookUrl: '',
      returnPolicy: '',
      pixelId: '',
      whatsappNumber: '',
    });

    await http.post('/v1/auth/logout').expect(204);
    await http.get('/v1/auth/me').expect(401);
  });

  it('refuses a taken subdomain, and a second shop when the plan includes one', async () => {
    const http = request.agent(app.getHttpServer());
    const signIn = async (phone: string) => {
      await http.post('/v1/auth/otp/request').send({ phone }).expect(200);
      await http.post('/v1/auth/otp/verify').send({ phone, code: lastCode() }).expect(200);
    };
    const body = { name: 'Rupkotha', subdomain: 'rupkotha', category: 'clothing', sellerType: 'existing' };
    await signIn(PHONE);
    await http.post('/v1/shops').send(body).expect(201);
    const second = await http.post('/v1/shops').send({ ...body, subdomain: 'rupkotha-two' }).expect(403);
    expect(second.body.error).toBe('plan_limit');
    await signIn('01799999999');
    const again = await http.post('/v1/shops').send(body).expect(409);
    expect(again.body.error).toBe('subdomain_taken');
  });

  it('limits login codes to 3 per phone per 10 minutes', async () => {
    // Called on the service so the separate per-IP request throttle doesn't interfere.
    const auth = app.get(AuthService);
    for (let i = 0; i < 3; i++) await auth.requestOtp({ phone: PHONE });
    await expect(auth.requestOtp({ phone: PHONE })).rejects.toMatchObject({ status: 429 });
    expect(sms.sent).toHaveLength(3);
  });

  it('blocks shop creation without a session', async () => {
    await request(app.getHttpServer())
      .post('/v1/shops')
      .send({ name: 'X shop', subdomain: 'xshop', category: 'other', sellerType: 'new' })
      .expect(401);
  });
});
