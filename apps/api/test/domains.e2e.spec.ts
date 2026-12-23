import { DomainsService } from '../src/domains/domains.module';
import { DomainProvider, type MockDomains } from '../src/domains/domain-provider';
import { startApp, type Harness, type Seller } from './harness';

describe('Phase 4: own domains', () => {
  let h: Harness;
  let seller: Seller;
  let rival: Seller;
  let dns: MockDomains;
  const HOST = 'www.rupkotha.com';

  const set = (who: Seller, host = 'rupkotha.com') => h.as(who, 'put', '/domain').send({ host });
  const status = async (who = seller) => (await h.as(who, 'post', '/domain/check').expect(200)).body.domain;
  const find = (host = HOST) => h.http().get(`/v1/public/domains/${host}`);
  const age = (hours: number, who = seller) => h.prisma.domain.update({ where: { shopId: who.shopId }, data: { checkedAt: new Date(Date.now() - hours * 3_600_000) } });
  const sweep = () => h.app.get(DomainsService).sweep();

  beforeAll(async () => {
    h = await startApp();
    dns = h.app.get(DomainProvider);
  });
  beforeEach(async () => {
    await h.reset();
    dns.records.clear();
    dns.everyRecordRight = false;
    dns.ready = true;
    dns.removed.length = 0;
    seller = await h.newSeller('01711111111', 'rupkotha');
    rival = await h.newSeller('01722222222', 'rival-shop');
    await h.setPlan(seller, 'growth');
    await h.setPlan(rival, 'growth');
  });
  afterAll(() => h.app.close());

  it('opens the shop at its own domain once the DNS record is right', async () => {
    const added = await set(seller).expect(200);
    expect(added.body.domain).toMatchObject({ host: HOST, status: 'waiting', record: { type: 'CNAME', name: 'www', value: 'rupkotha.localhost' } });
    await find().expect(404);
    await h.http().get(`/v1/public/domains/check?domain=${HOST}`).expect(404);

    dns.records.set(HOST, ['rupkotha.localhost']);
    dns.ready = false;
    expect((await status()).status).toBe('securing');
    dns.ready = true;
    expect((await status()).status).toBe('active');
    expect((await find().expect(200)).body).toEqual({ subdomain: 'rupkotha', redirect: false });
    await h.http().get(`/v1/public/domains/check?domain=${HOST}`).expect(200);
    expect((await h.http().get('/v1/public/shops/rupkotha').expect(200)).body.url).toBe(`https://${HOST}`);

    const product = await h.newProduct(seller);
    expect((await h.as(seller, 'post', '/posts').send({ productId: product.id }).expect(201)).body.link).toContain(`https://${HOST}/p/`);
  });

  it('gives a domain to the shop its record names, not to whoever asked first', async () => {
    await set(rival).expect(200);
    await set(seller).expect(200);
    dns.records.set(HOST, ['rupkotha.localhost']);
    expect((await status(rival)).status).toBe('waiting');
    expect((await status(seller)).status).toBe('active');
    // The owner sells the name, and its new owner points it at their own shop.
    dns.records.set(HOST, ['rival-shop.localhost']);
    expect((await status(rival)).status).toBe('active');
    expect((await find().expect(200)).body.subdomain).toBe('rival-shop');
    expect((await h.as(seller, 'get', '/domain').expect(200)).body.domain.status).toBe('waiting');
  });

  it('lets go only when the record is gone for three days', async () => {
    dns.records.set(HOST, ['rupkotha.localhost']);
    await set(seller).expect(200);
    dns.records.set(HOST, new Error('SERVFAIL'));
    for (let i = 0; i < 4; i++) await age(25).then(sweep);
    await find().expect(200);
    dns.records.set(HOST, []);
    for (let i = 0; i < 5; i++) expect((await status()).status).toBe('active');
    for (let i = 0; i < 2; i++) await age(25).then(sweep);
    expect((await h.as(seller, 'get', '/domain').expect(200)).body.domain).toMatchObject({ status: 'active', losing: true });
    await age(25).then(sweep);
    await find().expect(404);
  });

  it('sends buyers to the subdomain when the plan has no own domains', async () => {
    dns.records.set(HOST, ['rupkotha.localhost']);
    await set(seller).expect(200);
    await h.setPlan(seller, 'starter');
    expect((await find().expect(200)).body).toEqual({ subdomain: 'rupkotha', redirect: true });
    await set(seller, 'other.com').expect(403);
  });

  it('removes a domain here and at the certificate company', async () => {
    dns.records.set(HOST, ['rupkotha.localhost']);
    await set(seller).expect(200);
    expect((await h.as(seller, 'delete', '/domain').expect(200)).body.domain).toBeNull();
    expect(dns.removed).toEqual([`mock-${HOST}`]);
    await find().expect(404);
  });

  it('refuses our own addresses and other shops’ settings', async () => {
    await set(seller, 'rival-shop.localhost').expect(400);
    await set(seller, 'not a domain').expect(400);
    await set(seller).expect(200);
    await h.expectPrivate(seller, rival, [
      ['get', '/domain'],
      ['put', '/domain', { host: 'x.com' }],
      ['post', '/domain/check'],
      ['delete', '/domain'],
    ]);
  });
});
