import type { ConnectableCourier, ShipmentStatus } from '@sellora/shared';
import { OutsideError, callOutside } from '../common/outside';

export type Credentials = Record<string, string>;
export type Store = { id: string; name: string };
export type Area = { id: string; name: string };
export type Parcel = {
  /** Our reference: shows in the courier's panel. */
  reference: string;
  name: string;
  phone: string;
  address: string;
  area: string;
  district: string;
  /** Taka, whole. */
  cod: number;
  value: number;
  /** Grams. */
  weight: number;
  quantity: number;
  description: string;
  note: string;
  storeId: string | null;
  areaId: string | null;
};
export type Booked = { consignmentId: string; trackingCode: string; trackingUrl: string | null; charge: number | null };
export type StatusReport = { status: ShipmentStatus | null; raw: string; charge?: number | null };

/** Hides what differs between couriers. New couriers only need one of these. */
export interface CourierAdapter {
  /** Proves the credentials work, and lists the places parcels are picked up from. */
  connect(credentials: Credentials): Promise<Store[]>;
  createShipment(credentials: Credentials, parcel: Parcel): Promise<Booked>;
  getStatus(credentials: Credentials, consignmentId: string): Promise<StatusReport>;
  /** Couriers that need their own area for every parcel. */
  getAreas?(credentials: Credentials, district: string): Promise<Area[]>;
  /** Taka. */
  estimateCharge?(credentials: Credentials, parcel: Pick<Parcel, 'cod' | 'weight' | 'storeId' | 'areaId'>): Promise<number | null>;
  /** Couriers whose API can take a booking back. The others need the seller to do it in the courier's panel. */
  cancel?(credentials: Credentials, consignmentId: string): Promise<void>;
}

/**
 * The formats below follow the couriers' merchant API documents and the open-source clients
 * built on them. They still have to be tried with a real merchant account: see docs/PHASE-1.md.
 */

function need<T>(value: T | null | undefined, courier: string): T {
  // They said yes but left out the id, so the parcel may exist.
  if (value === null || value === undefined || value === '') throw new OutsideError('unsure', `${courier} sent an answer we can't read.`);
  return value;
}

const slug = (s: string) => s.trim().toLowerCase().replace(/[\s-]+/g, '_');

const STEADFAST = 'https://portal.packzy.com/api/v1';
const STEADFAST_STATUS: Record<string, ShipmentStatus> = {
  in_review: 'booked',
  pending: 'in_transit',
  hold: 'held',
  // "Approval pending" can still change, so the order isn't finished yet.
  delivered_approval_pending: 'in_transit',
  partial_delivered_approval_pending: 'in_transit',
  cancelled_approval_pending: 'in_transit',
  delivered: 'delivered',
  partial_delivered: 'partial',
  cancelled: 'returned',
};

export class SteadfastAdapter implements CourierAdapter {
  private call<T extends { status?: number }>(c: Credentials, path: string, json?: object): Promise<T> {
    return callOutside<T>('Steadfast', STEADFAST + path, { json, headers: { 'Api-Key': c.apiKey ?? '', 'Secret-Key': c.secretKey ?? '' } });
  }

  async connect(c: Credentials) {
    const res = await this.call<{ status?: number; current_balance?: unknown }>(c, '/get_balance');
    if (res.current_balance === undefined) throw new OutsideError('auth', 'Steadfast did not accept these keys.');
    return [];
  }

  async createShipment(c: Credentials, p: Parcel) {
    const res = await this.call<{ status?: number; message?: string; errors?: unknown; consignment?: { consignment_id: number; tracking_code: string } }>(c, '/create_order', {
      invoice: p.reference,
      recipient_name: p.name.slice(0, 100),
      recipient_phone: p.phone,
      recipient_address: `${p.address}, ${p.area}, ${p.district}`.slice(0, 250),
      cod_amount: p.cod,
      note: p.note,
      item_description: p.description.slice(0, 250),
    });
    if (!res.consignment && res.status !== 200) throw new OutsideError('refused', res.message ?? 'Steadfast refused this parcel.', res);
    const { consignment_id, tracking_code } = need(res.consignment, 'Steadfast');
    return {
      consignmentId: String(need(consignment_id, 'Steadfast')),
      trackingCode: tracking_code,
      trackingUrl: `https://steadfast.com.bd/t/${encodeURIComponent(tracking_code)}`,
      charge: null,
    };
  }

  async getStatus(c: Credentials, id: string) {
    const { delivery_status: raw = 'unknown' } = await this.call<{ status?: number; delivery_status?: string }>(c, `/status_by_cid/${encodeURIComponent(id)}`);
    return { status: STEADFAST_STATUS[slug(raw)] ?? null, raw };
  }
}

const PATHAO = 'https://api-hermes.pathao.com/aladdin/api/v1';
const PATHAO_STATUS: Record<string, ShipmentStatus> = {
  pending: 'booked',
  pickup_requested: 'booked',
  assigned_for_pickup: 'booked',
  pickup_failed: 'booked',
  pickup_cancelled: 'cancelled',
  pickup_cancel: 'cancelled',
  cancelled: 'cancelled',
  picked: 'in_transit',
  picked_up: 'in_transit',
  at_the_sorting_hub: 'in_transit',
  in_transit: 'in_transit',
  received_at_last_mile_hub: 'in_transit',
  assigned_for_delivery: 'in_transit',
  delivery_failed: 'in_transit',
  on_hold: 'held',
  hold: 'held',
  delivered: 'delivered',
  paid: 'delivered',
  payment_invoice: 'delivered',
  partial_delivery: 'partial',
  partial_delivered: 'partial',
  return: 'returned',
  returned: 'returned',
  paid_return: 'returned',
};

export class PathaoAdapter implements CourierAdapter {
  /** Tokens last days. Kept in memory only; after a restart we ask again. */
  private readonly tokens = new Map<string, { token: string; until: number }>();

  private async token(c: Credentials, fresh = false): Promise<string> {
    const key = `${c.clientId}:${c.username}:${c.password}:${c.clientSecret}`;
    const known = this.tokens.get(key);
    if (known && !fresh && known.until > Date.now()) return known.token;
    const res = await callOutside<{ access_token?: string; expires_in?: number }>('Pathao', `${PATHAO}/issue-token`, {
      json: { client_id: c.clientId, client_secret: c.clientSecret, grant_type: 'password', username: c.username, password: c.password },
    }).catch((e) => {
      // A wrong password comes back as "refused"; it still means the credentials are the problem.
      if (e instanceof OutsideError && e.kind === 'refused') throw new OutsideError('auth', e.message, e.body);
      throw e;
    });
    if (!res.access_token) throw new OutsideError('auth', 'Pathao did not accept these details.');
    this.tokens.set(key, { token: res.access_token, until: Date.now() + Math.max(60, (res.expires_in ?? 3600) - 600) * 1000 });
    return res.access_token;
  }

  private async call<T>(c: Credentials, path: string, json?: object): Promise<T> {
    const go = (token: string) => callOutside<{ data?: T }>('Pathao', PATHAO + path, { json, headers: { Authorization: `Bearer ${token}` } });
    const res = await go(await this.token(c)).catch(async (e) => {
      if (e instanceof OutsideError && e.kind === 'auth') return go(await this.token(c, true));
      throw e;
    });
    return need(res.data, 'Pathao');
  }

  async connect(c: Credentials) {
    const { data = [] } = await this.call<{ data?: { store_id: number; store_name: string }[] }>(c, '/stores');
    if (!data.length) throw new OutsideError('refused', 'Add a pickup store in your Pathao panel first.');
    return data.map((s) => ({ id: String(s.store_id), name: s.store_name }));
  }

  async createShipment(c: Credentials, p: Parcel) {
    const res = await this.call<{ consignment_id: string; delivery_fee?: number }>(c, '/orders', {
      store_id: Number(p.storeId),
      merchant_order_id: p.reference,
      recipient_name: p.name.padEnd(3, '.').slice(0, 100),
      recipient_phone: p.phone,
      // Pathao finds the city and zone from the address.
      recipient_address: `${p.address}, ${p.area}, ${p.district}`.slice(0, 220),
      delivery_type: 48,
      item_type: 2,
      item_quantity: p.quantity,
      item_weight: Math.min(10, Math.max(0.5, p.weight / 1000)),
      item_description: p.description.slice(0, 250),
      special_instruction: p.note,
      amount_to_collect: p.cod,
    });
    const id = need(res.consignment_id, 'Pathao');
    return {
      consignmentId: id,
      trackingCode: id,
      trackingUrl: `https://merchant.pathao.com/tracking?consignment_id=${encodeURIComponent(id)}&phone=${p.phone}`,
      charge: res.delivery_fee ?? null,
    };
  }

  async getStatus(c: Credentials, id: string) {
    const { order_status: raw = 'unknown' } = await this.call<{ order_status?: string }>(c, `/orders/${encodeURIComponent(id)}/info`);
    return { status: PATHAO_STATUS[slug(raw)] ?? null, raw };
  }
}

const REDX = 'https://openapi.redx.com.bd/v1.0.0-beta';
const REDX_STATUS: Record<string, ShipmentStatus> = {
  pickup_pending: 'booked',
  pickup_requested: 'booked',
  ready_for_delivery: 'in_transit',
  delivery_in_progress: 'in_transit',
  agent_area_change: 'in_transit',
  agent_hold: 'held',
  agent_returning: 'in_transit',
  delivered: 'delivered',
  delivery_payment_collected: 'delivered',
  partial_delivered: 'partial',
  returned: 'returned',
  cancelled: 'cancelled',
};

export class RedxAdapter implements CourierAdapter {
  private call<T>(c: Credentials, path: string, json?: object, method?: string): Promise<T> {
    return callOutside<T>('RedX', REDX + path, { json, method, headers: { 'API-ACCESS-TOKEN': `Bearer ${c.token}` } });
  }

  async connect(c: Credentials) {
    const { pickup_stores: stores = [] } = await this.call<{ pickup_stores?: { id: number; name: string }[] }>(c, '/pickup/stores');
    if (!stores.length) throw new OutsideError('refused', 'Add a pickup store in your RedX panel first.');
    return stores.map((s) => ({ id: String(s.id), name: s.name }));
  }

  async getAreas(c: Credentials, district: string) {
    const { areas = [] } = await this.call<{ areas?: { id: number; name: string }[] }>(c, `/areas?district_name=${encodeURIComponent(district)}`);
    return areas.map((a) => ({ id: String(a.id), name: a.name }));
  }

  async estimateCharge(c: Credentials, p: Pick<Parcel, 'cod' | 'weight' | 'storeId' | 'areaId'>) {
    if (!p.areaId || !p.storeId) return null;
    const { pickup_store: store } = await this.call<{ pickup_store?: { area_id: number } }>(c, `/pickup/store/info/${encodeURIComponent(p.storeId)}`);
    if (!store) return null;
    const query = new URLSearchParams({
      delivery_area_id: p.areaId,
      pickup_area_id: String(store.area_id),
      cash_collection_amount: String(p.cod),
      weight: String(p.weight),
    });
    const res = await this.call<{ deliveryCharge?: number; codCharge?: number }>(c, `/charge/charge_calculator?${query}`);
    return res.deliveryCharge === undefined ? null : res.deliveryCharge + (res.codCharge ?? 0);
  }

  async createShipment(c: Credentials, p: Parcel) {
    const areas = await this.getAreas(c, p.district);
    const area = areas.find((a) => a.id === p.areaId) ?? areas.find((a) => slug(a.name) === slug(p.area));
    if (!area) throw new OutsideError('refused', 'Choose the RedX delivery area for this order.');
    const { tracking_id } = await this.call<{ tracking_id?: string }>(c, '/parcel', {
      customer_name: p.name,
      customer_phone: p.phone,
      delivery_area: area.name,
      delivery_area_id: Number(area.id),
      customer_address: `${p.address}, ${p.area}`,
      merchant_invoice_id: p.reference,
      cash_collection_amount: String(p.cod),
      parcel_weight: p.weight,
      instruction: p.note,
      value: p.value,
      pickup_store_id: Number(p.storeId),
    });
    const id = need(tracking_id, 'RedX');
    return { consignmentId: id, trackingCode: id, trackingUrl: `https://redx.com.bd/track-parcel/?trackingId=${encodeURIComponent(id)}`, charge: null };
  }

  async getStatus(c: Credentials, id: string) {
    const { parcel } = await this.call<{ parcel?: { status?: string; charge?: number } }>(c, `/parcel/info/${encodeURIComponent(id)}`);
    const raw = parcel?.status ?? 'unknown';
    return { status: REDX_STATUS[slug(raw)] ?? null, raw, charge: parcel?.charge ?? null };
  }

  async cancel(c: Credentials, id: string) {
    await this.call(
      c,
      '/parcels',
      { entity_type: 'parcel-tracking-id', entity_id: id, update_details: { property_name: 'status', new_value: 'cancelled', reason: 'Cancelled by the shop' } },
      'PATCH',
    );
  }
}

/** Stands in for a courier in development and tests. Parcels move on their own with time. */
export class MockCourierAdapter implements CourierAdapter {
  readonly parcels: Parcel[] = [];
  /** Tests decide what happens next. */
  readonly statuses = new Map<string, string>();
  fail: OutsideError | null = null;

  async connect(c: Credentials) {
    if (c.key === 'wrong') throw new OutsideError('auth', 'The test courier did not accept this.');
    return [{ id: '1', name: 'Main store' }, { id: '2', name: 'Second store' }];
  }

  async createShipment(_: Credentials, parcel: Parcel) {
    if (this.fail) throw this.fail;
    this.parcels.push(parcel);
    const id = `T${Date.now().toString(36).toUpperCase()}${this.parcels.length}`;
    return { consignmentId: id, trackingCode: id, trackingUrl: null, charge: parcel.district === 'Dhaka City' ? 60 : 120 };
  }

  async getStatus(_: Credentials, id: string) {
    const age = Date.now() - parseInt(id.slice(1, 9), 36);
    const raw = this.statuses.get(id) ?? (age > 4 * 60_000 ? 'delivered' : age > 60_000 ? 'in_transit' : 'booked');
    return { status: raw as ShipmentStatus, raw };
  }

  async estimateCharge() {
    return 60;
  }

  async cancel() {}
}

export function makeAdapters(): Record<ConnectableCourier, CourierAdapter> & { mock: MockCourierAdapter } {
  return { steadfast: new SteadfastAdapter(), pathao: new PathaoAdapter(), redx: new RedxAdapter(), mock: new MockCourierAdapter() };
}
