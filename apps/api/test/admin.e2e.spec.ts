import { hashPassword } from '../src/common/password';
import { PayProvider, type MockPay } from '../src/billing/payments';
import { startApp, type Harness, type Method, type Seller } from './harness';

const [ADMIN, PASSWORD] = ['team@example.com', 'a long test password'];
const DAY = 24 * 60 * 60_000;

describe('Phase 4: platform admin', () => {
  let h: Harness;
  let seller: Seller;
  let admin: string;
  let hash: string;
  const call = (method: Method, path: string, body?: object, cookie = admin) => h.http()[method](`/v1/admin${path}`).set('Cookie', cookie).send(body);
  const sub = () => h.prisma.subscription.findUniqueOrThrow({ where: { shopId: seller.shopId } });

  const login = (email: string, password: string) => h.http().post('/v1/admin/login').send({ email, password });
  const cookieOf = (res: { headers: Record<string, unknown> }) => (res.headers['set-cookie'] as string[])[0]!.split(';')[0]!;

  beforeAll(async () => {
    h = await startApp();
    hash = await hashPassword(PASSWORD);
  });
  beforeEach(async () => {
    await h.reset();
    await h.prisma.switch.deleteMany();
    seller = await h.newSeller('01711111111', 'rupkotha');
    await h.prisma.admin.deleteMany();
    await h.prisma.admin.create({ data: { email: ADMIN, password: hash } });
    admin = cookieOf(await login(ADMIN, PASSWORD).expect(204));
  });
  afterEach(async () => {
    // The list of switches is remembered for a few seconds.
    for (const key of ['signups', 'ai']) await call('put', `/switches/${key}`, { off: false });
  });
  afterAll(() => h.app.close());

  it('does not exist for anyone else', async () => {
    const routes: [Method, string, object?][] = [
      ['get', '/me'], ['get', '/overview'], ['get', '/shops'], ['get', `/shops/${seller.shopId}`], ['get', '/payments'], ['get', '/ai'], ['get', '/reports'], ['get', '/switches'], ['get', '/log'],
      ['post', `/shops/${seller.shopId}/credits`, { credits: 100, note: 'mine' }], ['post', `/shops/${seller.shopId}/extend`, { days: 100, note: 'mine' }], ['post', `/shops/${seller.shopId}/plan`, { plan: 'pro', note: 'mine' }],
      ['post', `/shops/${seller.shopId}/suspend`, { note: 'mine' }], ['post', `/shops/${seller.shopId}/reactivate`, { note: 'mine' }], ['post', '/payments/x/approve', { note: 'mine' }], ['post', '/payments/x/refund', { note: 'mine' }],
      ['post', '/reports/x/close', { note: 'mine' }], ['put', '/switches/ai', { off: true }],
    ];
    for (const [method, path, body] of routes) {
      expect([path, (await call(method, path, body, seller.cookie)).status]).toEqual([path, 401]);
      expect([path, (await h.http()[method](`/v1/admin${path}`).send(body)).status]).toEqual([path, 401]);
    }
    await call('get', '/me').expect(200);
  });

  it('lets the team in with an email and password only', async () => {
    const wrong = await login(ADMIN, 'not the password').expect(401);
    const unknown = await login('nobody@example.com', PASSWORD).expect(401);
    expect(unknown.body).toEqual(wrong.body);
    await login(ADMIN, '').expect(400);
    const res = await login(' TEAM@example.com ', PASSWORD).expect(204);
    expect((res.headers['set-cookie'] as unknown as string[])[0]).toMatch(/HttpOnly.*SameSite=Strict/);
    expect(JSON.stringify(await h.prisma.admin.findMany())).not.toContain(PASSWORD);
  });

  it('keeps admin and seller sessions apart, also for the same email', async () => {
    await h.http().post('/v1/auth/otp/request').send({ email: ADMIN }).expect(200);
    const code = /(\d{6})/.exec(h.email.sent.at(-1)!.text)![1];
    const token = cookieOf(await h.http().post('/v1/auth/otp/verify').send({ email: ADMIN, code }).expect(200)).split('=')[1];
    await call('get', '/me', undefined, `sellora_session=${token}`).expect(401);
    await call('get', '/me', undefined, `sellora_admin=${token}`).expect(401);
    await h.http().get('/v1/auth/me').set('Cookie', `sellora_session=${admin.split('=')[1]}`).expect(401);
  });

  it('signs out', async () => {
    await h.http().post('/v1/admin/logout').set('Cookie', admin).expect(204);
    await call('get', '/me').expect(401);
  });

  it('changes the password and signs out everywhere else', async () => {
    const elsewhere = cookieOf(await login(ADMIN, PASSWORD).expect(204));
    const next = 'a brand new password';
    await call('post', '/password', { current: 'wrong password', next }).expect(400);
    await call('post', '/password', { current: PASSWORD, next: 'short' }).expect(400);
    await call('post', '/password', { current: PASSWORD, next }, seller.cookie).expect(401);
    await call('get', '/me', undefined, elsewhere).expect(200);
    await call('post', '/password', { current: PASSWORD, next }).expect(204);
    await call('get', '/me').expect(200);
    await call('get', '/me', undefined, elsewhere).expect(401);
    await login(ADMIN, PASSWORD).expect(401);
    await login(ADMIN, next).expect(204);
  });

  it("takes changes from the admin's own site only", async () => {
    await h.http().put('/v1/admin/switches/ai').set('Cookie', admin).set('Origin', 'https://evil.example').send({ off: true }).expect(403);
  });

  it('finds shops by name, link and phone, and shows one without its buyers', async () => {
    const product = await h.newProduct(seller);
    await h.pub(seller, 'post', '/orders').send(h.orderFor(product.id)).expect(201);
    for (const q of ['RUPK', '01711111111', '+8801711111111']) expect((await call('get', `/shops?q=${encodeURIComponent(q)}`).expect(200)).body.shops).toMatchObject([{ id: seller.shopId, orders: 1 }]);
    expect((await call('get', '/shops?status=active').expect(200)).body.total).toBe(0);
    expect((await call('get', '/shops?status=trial&plan=starter').expect(200)).body.total).toBe(1);
    const shop = await call('get', `/shops/${seller.shopId}`).expect(200);
    expect(shop.body).toMatchObject({ credits: 30, counts: { orders: 1, orders30: 1 }, members: [{ role: 'owner', phone: '01711111111' }] });
    expect(JSON.stringify(shop.body)).not.toContain('Nadia');
    expect((await call('get', '/overview').expect(200)).body).toMatchObject({ newShops: 1, orders: 1 });
    await call('get', '/ai').expect(200);
  });

  it('closes a shop and opens it again, and writes down who did it', async () => {
    await call('post', `/shops/${seller.shopId}/suspend`, { note: '' }).expect(400);
    await call('post', `/shops/${seller.shopId}/suspend`, { note: 'Sells fake phones' }).expect(200);
    await h.http().get('/v1/public/shops/rupkotha').expect(404);
    expect((await h.as(seller, 'post', '/products').send({ name: 'X', price: 1000 }).expect(403)).body.error).toBe('suspended');
    await h.as(seller, 'get', '/orders').expect(200);
    await call('post', `/shops/${seller.shopId}/reactivate`, { note: 'Removed them' }).expect(200);
    await h.http().get('/v1/public/shops/rupkotha').expect(200);
    expect((await call('get', '/log').expect(200)).body.log.map((l: { action: string; note: string; who: string }) => [l.action, l.note, l.who])).toEqual([
      ['admin.reactivated', 'Removed them', ADMIN],
      ['admin.suspended', 'Sells fake phones', ADMIN],
    ]);
  });

  it('changes the end date, the plan and the credits', async () => {
    await h.prisma.subscription.update({ where: { shopId: seller.shopId }, data: { status: 'expired', periodEnd: new Date(Date.now() - 30 * DAY) } });
    await call('post', `/shops/${seller.shopId}/extend`, { days: 7, note: 'Payment trouble' }).expect(200);
    expect(await sub()).toMatchObject({ status: 'trial' });
    expect((await sub()).periodEnd.getTime()).toBeGreaterThan(Date.now() + 6.9 * DAY);
    await call('post', `/shops/${seller.shopId}/plan`, { plan: 'growth', note: 'Pilot seller' }).expect(200);
    expect((await sub()).plan).toBe('growth');
    expect((await call('post', `/shops/${seller.shopId}/credits`, { credits: 50, note: 'Sorry' }).expect(200)).body.credits).toBe(80);
  });

  it('settles a payment that needed a look', async () => {
    const pay = h.app.get<MockPay>(PayProvider);
    const buy = async (amount?: number) => {
      const { id } = (await h.as(seller, 'post', '/billing/checkout').send({ kind: 'subscription', plan: 'starter', cycle: 'monthly' }).expect(201)).body;
      pay.answers.set(id, { state: 'paid', amount: amount ?? 99_900, method: 'Visa', reference: id, risky: true });
      await h.http().get(`/v1/billing/return/${id}`).expect(303);
      return id as string;
    };
    const first = await buy();
    expect((await call('get', '/payments?status=review').expect(200)).body.payments).toMatchObject([{ id: first, shop: 'rupkotha', problem: 'The payment company marked it as risky.' }]);
    await call('post', `/payments/${first}/approve`, { note: 'Called the owner' }).expect(200);
    expect((await sub()).status).toBe('active');
    await call('post', `/payments/${first}/approve`, { note: 'Again' }).expect(409);

    const second = await buy();
    await call('post', `/payments/${second}/refund`, { note: 'Stolen card' }).expect(200);
    await call('post', `/payments/${second}/refund`, { note: 'Again' }).expect(400);
    expect((await h.prisma.payment.findUniqueOrThrow({ where: { id: second } })).status).toBe('refunded');
  });

  it('takes reports from buyers', async () => {
    await h.pub(seller, 'post', '/reports').send({ reason: 'fake', text: 'short' }).expect(400);
    await h.pub(seller, 'post', '/reports').send({ reason: 'fake', text: 'The saree is not silk at all', phone: '01811111111' }).expect(204);
    const [report] = (await call('get', '/reports').expect(200)).body;
    expect(report).toMatchObject({ reason: 'fake', phone: '01811111111', shop: { name: 'rupkotha' } });
    await call('post', `/reports/${report.id}/close`, { note: 'Seller changed the text' }).expect(200);
    expect((await call('get', '/reports').expect(200)).body).toEqual([]);
    expect((await call('get', '/reports?closed=true').expect(200)).body).toMatchObject([{ answer: 'Seller changed the text' }]);
  });

  it('switches things off for everyone', async () => {
    await call('put', '/switches/signups', { off: true, note: 'Too many fakes' }).expect(200);
    await call('put', '/switches/ai', { off: true }).expect(200);
    await call('put', '/switches/nothing', { off: true }).expect(400);
    const cookie = await h.signIn('01722222222');
    const make = () => h.http().post('/v1/shops').set('Cookie', cookie).send({ name: 'New', subdomain: 'new-shop', category: 'clothing', sellerType: 'new' });
    expect((await make().expect(503)).body.error).toBe('switched_off');
    const product = await h.newProduct(seller);
    await h.as(seller, 'post', '/ai/jobs').send({ type: 'page', key: product.id, language: 'en', notes: '', requestId: '5b1f6a0e-52a6-4f7e-9d1e-0c5f0a9d7a11' }).expect(503);
    await call('put', '/switches/signups', { off: false }).expect(200);
    await make().expect(201);
  });
});
