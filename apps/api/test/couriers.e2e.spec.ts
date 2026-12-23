import { OutsideError } from '../src/common/outside';
import { decryptJson, encryptJson } from '../src/common/vault';
import { PathaoAdapter, RedxAdapter, SteadfastAdapter, type Parcel } from '../src/couriers/adapters';
import { CouriersService } from '../src/couriers/couriers.service';
import { JobsService } from '../src/jobs/jobs.service';
import { startApp, type Harness, type Seller } from './harness';

describe('Phase 1: couriers, bulk actions and printing', () => {
  let h: Harness;
  let seller: Seller;
  let rival: Seller;
  let couriers: CouriersService;
  let jobs: JobsService;
  let productId: string;

  beforeAll(async () => {
    h = await startApp();
    couriers = h.app.get(CouriersService);
    jobs = h.app.get(JobsService);
  });
  beforeEach(async () => {
    await h.reset();
    seller = await h.newSeller('01711111111', 'rupkotha');
    rival = await h.newSeller('01722222222', 'rival-shop');
    productId = (await h.newProduct(seller, { stock: 10 })).id;
    couriers.adapters.mock.fail = null;
    couriers.adapters.mock.parcels.length = 0;
    couriers.adapters.mock.statuses.clear();
  });
  afterAll(() => h.app.close());

  const connect = (who = seller) => h.as(who, 'post', '/couriers').send({ provider: 'mock', credentials: { key: 'secret-key-1' } });
  const newOrder = async (extra: object = {}, ...steps: string[]) => {
    const order = (await h.as(seller, 'post', '/orders').send(h.orderFor(productId, extra)).expect(201)).body;
    await h.advance(seller, order.id, ...steps);
    return order as { id: string; number: number };
  };
  const get = async (id: string) => (await h.as(seller, 'get', `/orders/${id}`).expect(200)).body;
  const report = async (id: string, status: string) => {
    const { consignmentId } = await h.prisma.shipment.findFirstOrThrow({ where: { orderId: id, consignmentId: { not: null } }, orderBy: { createdAt: 'desc' } });
    couriers.adapters.mock.statuses.set(consignmentId!, status);
    return consignmentId!;
  };

  it('checks credentials, keeps them encrypted and never shows them', async () => {
    const wrong = await h.as(seller, 'post', '/couriers').send({ provider: 'mock', credentials: { key: 'wrong' } }).expect(400);
    expect(wrong.body.error).toBe('courier_auth');
    await h.as(seller, 'post', '/couriers').send({ provider: 'pathao', credentials: { clientId: 'x' } }).expect(400);
    const list = await connect().expect(201);
    expect(list.body.accounts).toMatchObject([{ provider: 'mock', isDefault: true, storeId: '1', problem: null }]);
    expect(JSON.stringify(list.body)).not.toContain('secret-key-1');
    const row = await h.prisma.courierAccount.findFirstOrThrow();
    expect(row.credentials).not.toContain('secret-key-1');
    expect(decryptJson(row.credentials, seller.shopId)).toEqual({ key: 'secret-key-1' });
    // Copied to another shop's row, it can't be read.
    expect(() => decryptJson(row.credentials, rival.shopId)).toThrow();
    expect(encryptJson('a', 's')).not.toBe(encryptJson('a', 's'));
    await h.as(seller, 'patch', '/couriers/mock').send({ storeId: '9' }).expect(400);
    expect((await h.as(seller, 'patch', '/couriers/mock').send({ storeId: '2' }).expect(200)).body.accounts[0].storeId).toBe('2');
  });

  it('books a confirmed order once, collects the total less the advance, and follows it to delivery', async () => {
    await connect().expect(201);
    const { id, number } = await newOrder();
    const book = () => h.as(seller, 'post', `/orders/${id}/shipments`).send({ provider: 'mock' });
    expect((await book().expect(409)).body.error).toBe('not_bookable');
    await h.advance(seller, id, 'confirmed');
    await h.as(seller, 'patch', `/orders/${id}`).send({ advancePaid: 50000, address: 'House 9, Road 2, near the mosque' }).expect(200);
    const results = await Promise.all([book(), book(), book()]);
    expect(results.map((r) => r.status).sort()).toEqual([201, 409, 409]);
    expect(couriers.adapters.mock.parcels).toMatchObject([
      { reference: `rupkotha-${number}`, cod: 1060, address: 'House 9, Road 2, near the mosque', description: '1 x Red Saree', district: 'Dhaka City' },
    ]);
    expect((await get(id)).shipments).toMatchObject([{ status: 'booked', courier: 'Test courier', charge: 6000, cod: 106000 }]);
    await h.as(seller, 'post', `/orders/${id}/status`).send({ status: 'cancelled' }).expect(409);
    await h.as(seller, 'patch', `/orders/${id}`).send({ advancePaid: 0 }).expect(409);

    // A webhook only makes us ask the courier; what it claims doesn't count.
    const consignment = await report(id, 'in_transit');
    const { url } = (await h.as(seller, 'get', '/couriers/mock/webhook').expect(200)).body;
    const path = new URL(url).pathname;
    await h.http().post(path).send({ consignment_id: consignment, status: 'Delivered' }).expect(200);
    await jobs.drain();
    expect(await get(id)).toMatchObject({ status: 'shipped', shipments: [{ status: 'in_transit' }] });
    await h.http().post('/v1/webhooks/couriers/guess').send({ consignment_id: consignment }).expect(404);

    await report(id, 'delivered');
    await h.prisma.shipment.updateMany({ data: { nextCheckAt: new Date(0) } });
    await jobs.run('courier.sweep');
    await jobs.drain();
    const done = await get(id);
    expect(done).toMatchObject({ status: 'delivered', shipments: [{ status: 'delivered' }] });
    expect(done.events.map((e: { status: string }) => e.status)).toEqual(['new', 'confirmed', 'packed', 'shipped', 'delivered']);
    expect((await h.prisma.shipment.findFirstOrThrow()).nextCheckAt).toBeNull();
  });

  it('puts stock back when the courier returns a parcel, and leaves a partly delivered one to the seller', async () => {
    await connect().expect(201);
    const stock = async () => (await h.prisma.product.findUniqueOrThrow({ where: { id: productId } })).stock;
    const a = await newOrder({}, 'confirmed');
    const b = await newOrder({}, 'confirmed');
    for (const { id } of [a, b]) await h.as(seller, 'post', `/orders/${id}/shipments`).send({ provider: 'mock' }).expect(201);
    expect(await stock()).toBe(8);
    await report(a.id, 'returned');
    await report(b.id, 'partial');
    expect((await h.as(seller, 'post', `/orders/${a.id}/shipments/refresh`).expect(200)).body.status).toBe('returned');
    expect((await h.as(seller, 'post', `/orders/${b.id}/shipments/refresh`).expect(200)).body).toMatchObject({ status: 'confirmed', shipments: [{ status: 'partial' }] });
    expect(await stock()).toBe(9);
  });

  it('never books twice when the courier does not answer, and says what to do', async () => {
    await connect().expect(201);
    const { id, number } = await newOrder({}, 'confirmed');
    const book = () => h.as(seller, 'post', `/orders/${id}/shipments`).send({ provider: 'mock' }).expect(201);
    couriers.adapters.mock.fail = new OutsideError('unsure', 'timeout');
    const [failed] = (await book()).body.shipments;
    expect(failed).toMatchObject({ status: 'failed' });
    expect(failed.problem).toContain(`Look for order ${number}`);
    await jobs.run('courier.sweep');
    await jobs.drain();
    expect(couriers.adapters.mock.parcels).toHaveLength(0);
    expect((await h.as(seller, 'get', '/overview')).body.notBooked).toBe(1);
    expect((await h.as(seller, 'get', '/orders?failed=1')).body).toMatchObject({ total: 1, notBooked: 1 });

    couriers.adapters.mock.fail = new OutsideError('auth', 'Token expired');
    await book();
    expect((await h.as(seller, 'get', '/couriers')).body.accounts[0].problem).toBe('Token expired');
    couriers.adapters.mock.fail = null;
    const booked = (await book()).body.shipments[0];
    expect(booked.status).toBe('booked');
    expect(couriers.adapters.mock.parcels[0]!.reference).toBe(`rupkotha-${number}-3`);
    expect((await h.as(seller, 'get', '/couriers')).body.accounts[0].problem).toBeNull();

    // Taking it back makes room for a parcel booked elsewhere.
    await h.as(seller, 'delete', `/orders/${id}/shipments/${booked.id}`).expect(200);
    const manual = { courierName: 'Sundarban', trackingCode: 'SB-1', trackingUrl: '' };
    await h.as(seller, 'post', `/orders/${id}/shipments/manual`).send({ ...manual, trackingUrl: 'javascript:alert(1)' }).expect(400);
    const after = await h.as(seller, 'post', `/orders/${id}/shipments/manual`).send(manual).expect(201);
    expect(after.body.shipments[0]).toMatchObject({ courier: 'Sundarban', trackingCode: 'SB-1', status: 'booked' });
  });

  it('works on many orders at once and reports the ones that did not go through', async () => {
    await connect().expect(201);
    const orders = [await newOrder(), await newOrder(), await newOrder({}, 'confirmed', 'packed')];
    const ids = orders.map((o) => o.id);
    const moved = await h.as(seller, 'post', '/orders/bulk/status').send({ ids, status: 'confirmed' }).expect(200);
    expect(moved.body).toMatchObject({ done: 2, problems: [{ number: orders[2]!.number }] });
    const other = (await h.newProduct(rival)).id;
    const theirs = (await h.as(rival, 'post', '/orders').send(h.orderFor(other)).expect(201)).body.id;
    const booked = await h.as(seller, 'post', '/orders/bulk/book').send({ ids: [...ids, theirs], provider: 'mock' }).expect(200);
    expect(booked.body).toMatchObject({ done: 3, problems: [{ id: theirs, number: null }] });
    expect((await h.as(seller, 'get', '/orders')).body.orders[0].shipment.status).toBe('queued');
    await jobs.drain();
    expect(couriers.adapters.mock.parcels).toHaveLength(3);
    const print = (await h.as(seller, 'get', `/orders/print?ids=${[...ids, theirs].join(',')}`).expect(200)).body;
    expect(print.orders).toHaveLength(3);
    expect(print.orders[0]).toMatchObject({ total: 156000, shipment: { status: 'booked' }, items: [{ name: 'Red Saree' }] });
    await h.as(seller, 'post', '/orders/bulk/status').send({ ids: Array(101).fill('x'), status: 'confirmed' }).expect(400);
  });

  it('fixes a wrong phone number without leaving an empty customer behind', async () => {
    const { id } = await newOrder({ note: 'Call first' });
    const fixed = await h.as(seller, 'patch', `/orders/${id}`).send({ phone: '01911111111', deliveryCharge: 0 }).expect(200);
    expect(fixed.body).toMatchObject({ phone: '01911111111', total: 150000, note: 'Call first' });
    expect((await h.as(seller, 'get', '/customers')).body.customers.map((c: { phone: string }) => c.phone)).toEqual(['01911111111']);
    await h.as(seller, 'patch', `/orders/${id}`).send({ advancePaid: 150001 }).expect(400);
  });

  it('limits what one shop adds to a buyer’s shared history', async () => {
    for (let i = 0; i < 4; i++) await newOrder({}, 'confirmed', 'packed', 'shipped', 'returned');
    expect(await h.prisma.deliveryHistory.findFirstOrThrow()).toMatchObject({ delivered: 0, returned: 2 });
    const { id } = await newOrder({}, 'confirmed', 'packed', 'shipped', 'delivered');
    expect(await h.prisma.deliveryHistory.findFirstOrThrow()).toMatchObject({ delivered: 1, returned: 2 });
    await h.advance(seller, id, 'returned');
    expect(await h.prisma.deliveryHistory.findFirstOrThrow()).toMatchObject({ delivered: 0, returned: 2 });
  });

  it('keeps couriers private, within the plan, and away from order handlers', async () => {
    await h.expectPrivate(seller, rival, [
      ['get', '/couriers'],
      ['post', '/couriers', { provider: 'mock', credentials: { key: 'a' } }],
      ['patch', '/couriers/mock', { isDefault: true }],
      ['delete', '/couriers/mock'],
      ['get', '/couriers/mock/webhook'],
      ['get', '/couriers/mock/areas'],
      ['get', '/orders/print?ids=x'],
      ['patch', '/orders/x', { note: 'a' }],
      ['post', '/orders/bulk/status', { ids: ['x'], status: 'confirmed' }],
      ['post', '/orders/bulk/book', { ids: ['x'], provider: 'mock' }],
      ['post', '/orders/x/shipments', { provider: 'mock' }],
      ['post', '/orders/x/shipments/manual', { courierName: 'abc' }],
      ['post', '/orders/x/shipments/refresh'],
      ['delete', '/orders/x/shipments/y'],
    ]);
    await connect().expect(201);
    await h.setPlan(seller, 'basic');
    const stop = jest.spyOn(couriers.adapters.steadfast, 'connect').mockResolvedValue([]);
    const second = await h.as(seller, 'post', '/couriers').send({ provider: 'steadfast', credentials: { apiKey: 'a', secretKey: 'b' } }).expect(403);
    expect(second.body.error).toBe('plan_limit');
    stop.mockRestore();
    await h.as(seller, 'delete', '/couriers/mock').expect(200);
  });
});

describe('Courier adapters', () => {
  const parcel: Parcel = {
    reference: 'rupkotha-1001', name: 'Nadia', phone: '01811111111', address: 'House 1', area: 'Mirpur', district: 'Dhaka City',
    cod: 1560, value: 1500, weight: 700, quantity: 2, description: '2 x Saree', note: 'Call first', storeId: '55', areaId: '12',
  };
  const calls: { url: string; init: RequestInit }[] = [];
  const answers: { status?: number; body: unknown }[] = [];
  const real = global.fetch;
  beforeEach(() => {
    calls.length = 0;
    answers.length = 0;
    global.fetch = (async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      const { status = 200, body } = answers.shift()!;
      return new Response(typeof body === 'string' ? body : JSON.stringify(body), { status });
    }) as typeof fetch;
  });
  afterAll(() => {
    global.fetch = real;
  });
  const sent = (i = 0) => JSON.parse(String(calls[i]!.init.body));

  it('Steadfast: books, reads statuses, and tells a refusal from silence', async () => {
    const c = { apiKey: 'k', secretKey: 's' };
    const steadfast = new SteadfastAdapter();
    answers.push({ body: { status: 200, consignment: { consignment_id: 77, tracking_code: 'ABC' } } });
    expect(await steadfast.createShipment(c, parcel)).toMatchObject({ consignmentId: '77', trackingCode: 'ABC' });
    expect(calls[0]!.init.headers).toMatchObject({ 'Api-Key': 'k', 'Secret-Key': 's' });
    expect(sent()).toMatchObject({ invoice: 'rupkotha-1001', cod_amount: 1560, recipient_phone: '01811111111' });
    answers.push({ body: { status: 200, delivery_status: 'cancelled' } }, { body: { status: 200, delivery_status: 'something new' } });
    expect((await steadfast.getStatus(c, '77')).status).toBe('returned');
    expect((await steadfast.getStatus(c, '77')).status).toBeNull();
    answers.push({ body: { status: 400, errors: { recipient_phone: ['Invalid phone'] } } });
    await expect(steadfast.createShipment(c, parcel)).rejects.toMatchObject({ kind: 'refused' });
    answers.push({ status: 502, body: '<html>Bad gateway</html>' }, { body: { status: 200 } });
    await expect(steadfast.createShipment(c, parcel)).rejects.toMatchObject({ kind: 'unsure' });
    await expect(steadfast.createShipment(c, parcel)).rejects.toMatchObject({ kind: 'unsure' });
  });

  it('Pathao: signs in once, again when the token stops working, and sends weight in kilograms', async () => {
    const c = { clientId: 'i', clientSecret: 's', username: 'u', password: 'p' };
    const pathao = new PathaoAdapter();
    answers.push(
      { body: { access_token: 't1', expires_in: 86400 } },
      { body: { data: { consignment_id: 'DP1', delivery_fee: 80 } } },
      { status: 401, body: { message: 'Unauthorized' } },
      { body: { access_token: 't2', expires_in: 86400 } },
      { body: { data: { order_status: 'Assigned for Delivery' } } },
    );
    expect(await pathao.createShipment(c, parcel)).toMatchObject({ consignmentId: 'DP1', charge: 80 });
    expect(sent(1)).toMatchObject({ store_id: 55, item_weight: 0.7, amount_to_collect: 1560, delivery_type: 48 });
    expect((await pathao.getStatus(c, 'DP1')).status).toBe('in_transit');
    expect((calls[4]!.init.headers as Record<string, string>).Authorization).toBe('Bearer t2');
    answers.push({ status: 400, body: { message: 'The user credentials were incorrect.' } });
    await expect(new PathaoAdapter().connect(c)).rejects.toMatchObject({ kind: 'auth' });
  });

  it('RedX: finds the delivery area and sends weight in grams', async () => {
    const redx = new RedxAdapter();
    const areas = { body: { areas: [{ id: 12, name: 'Mirpur' }] } };
    answers.push(areas, { body: { tracking_id: '21A427' } }, areas);
    expect(await redx.createShipment({ token: 't' }, { ...parcel, areaId: null })).toMatchObject({ consignmentId: '21A427' });
    expect(sent(1)).toMatchObject({ delivery_area_id: 12, parcel_weight: 700, cash_collection_amount: '1560', pickup_store_id: 55 });
    await expect(redx.createShipment({ token: 't' }, { ...parcel, areaId: null, area: 'Nowhere' })).rejects.toMatchObject({ kind: 'refused' });
  });
});
