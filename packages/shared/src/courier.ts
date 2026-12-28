import { z } from 'zod';
import { MAX_ORDER_TOTAL, chargeSchema, discountSchema, orderBuyerFields, type OrderStatus } from './commerce';

/** `manual` = booked outside Sellora, the seller types the tracking code. `mock` exists outside production only. */
export const COURIERS = ['steadfast', 'pathao', 'redx', 'manual', 'mock'] as const;
export type Courier = (typeof COURIERS)[number];
/** Couriers that can be connected to an account. */
export const CONNECTABLE = ['steadfast', 'pathao', 'redx', 'mock'] as const;
export type ConnectableCourier = (typeof CONNECTABLE)[number];

export const COURIER_NAMES: Record<Courier, string> = {
  steadfast: 'Steadfast',
  pathao: 'Pathao',
  redx: 'RedX',
  manual: 'Another courier',
  mock: 'Test courier',
};

type CredentialField = { key: string; label: string; secret?: boolean };
/** What the seller copies from the courier's merchant panel. */
export const COURIER_FIELDS: Record<ConnectableCourier, { fields: CredentialField[]; where: string }> = {
  steadfast: {
    fields: [{ key: 'apiKey', label: 'API key' }, { key: 'secretKey', label: 'Secret key', secret: true }],
    where: 'Steadfast merchant panel, API section.',
  },
  pathao: {
    fields: [
      { key: 'clientId', label: 'Client ID' },
      { key: 'clientSecret', label: 'Client secret', secret: true },
      { key: 'username', label: 'Merchant email' },
      { key: 'password', label: 'Merchant password', secret: true },
    ],
    where: 'Pathao merchant panel, Developers API.',
  },
  redx: { fields: [{ key: 'token', label: 'Access token', secret: true }], where: 'RedX merchant panel, Developer API.' },
  mock: { fields: [{ key: 'key', label: 'Any text' }], where: 'For trying out booking. No parcel is sent.' },
};

export const SHIPMENT_STATUSES = [
  'queued', // Waiting for its turn to be sent to the courier
  'sending', // The courier is being called
  'failed', // The courier refused, or didn't answer
  'booked',
  'in_transit',
  'held',
  'delivered',
  'partial', // The buyer kept part of it. The seller decides what the order becomes.
  'returned',
  'cancelled',
] as const;
export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number];

export const SHIPMENT_LABELS: Record<ShipmentStatus, string> = {
  queued: 'Booking',
  sending: 'Booking',
  failed: 'Not booked',
  booked: 'Booked',
  in_transit: 'On the way',
  held: 'On hold',
  delivered: 'Delivered',
  partial: 'Partly delivered',
  returned: 'Returned',
  cancelled: 'Booking cancelled',
};

/** Still being worked on by the courier, so its status can change. */
export const OPEN_SHIPMENTS = ['queued', 'sending', 'booked', 'in_transit', 'held'] as const satisfies readonly ShipmentStatus[];
/** An order can have one of these. Failed and cancelled bookings make room for another. */
export const LIVE_SHIPMENTS = [...OPEN_SHIPMENTS, 'delivered', 'partial', 'returned'] as const satisfies readonly ShipmentStatus[];

/** What the order becomes when the courier reports this. */
export const ORDER_FOR_SHIPMENT: Partial<Record<ShipmentStatus, OrderStatus>> = {
  in_transit: 'shipped',
  held: 'shipped',
  delivered: 'delivered',
  returned: 'returned',
};

export const DEFAULT_WEIGHT = 500;
export const weightSchema = z.coerce.number().int().min(50, 'Weight is too low.').max(10_000, 'Couriers take up to 10 kg.');

export const connectCourierSchema = z.object({
  provider: z.enum(CONNECTABLE),
  credentials: z.record(z.string().trim().min(1, 'Fill in every field.').max(500)),
});
export type ConnectCourierInput = z.infer<typeof connectCourierSchema>;

export const courierSettingsSchema = z
  .object({ storeId: z.string().max(40), isDefault: z.literal(true) })
  .partial();
export type CourierSettingsInput = z.infer<typeof courierSettingsSchema>;

export const bookSchema = z.object({
  provider: z.enum(CONNECTABLE),
  weight: weightSchema.default(DEFAULT_WEIGHT),
  note: z.string().trim().max(200).default(''),
  /** The courier's own delivery area, for couriers that need one. */
  areaId: z.string().max(40).optional(),
});
export type BookInput = z.infer<typeof bookSchema>;

export const manualShipmentSchema = z.object({
  courierName: z.string().trim().min(2, 'Name the courier.').max(40),
  trackingCode: z.string().trim().max(60).default(''),
  trackingUrl: z.union([z.literal(''), z.string().url('Enter a full link.').startsWith('https://', 'The link must start with https://').max(300)]).default(''),
});
export type ManualShipmentInput = z.infer<typeof manualShipmentSchema>;

export const MAX_BULK = 100;
const ids = z.array(z.string().max(40)).min(1).max(MAX_BULK, `Choose up to ${MAX_BULK} orders.`);
export const bulkMoveSchema = z.object({ ids, status: z.enum(['confirmed', 'packed', 'shipped', 'delivered']) });
export type BulkMoveInput = z.infer<typeof bulkMoveSchema>;
export const bulkBookSchema = z.object({ ids, provider: z.enum(CONNECTABLE), weight: weightSchema.default(DEFAULT_WEIGHT) });
export type BulkBookInput = z.infer<typeof bulkBookSchema>;
export const printSchema = z.object({ ids: z.string().max(5000).transform((v) => v.split(',')).pipe(ids) });
export type BulkResult = { done: number; problems: { id: string; number: number | null; message: string }[] };

/** Corrections before an order leaves: a fuller address, a phone typo, money paid in advance. */
export const editOrderSchema = z
  .object({
    ...orderBuyerFields,
    // The default would clear the note on every other edit.
    note: orderBuyerFields.note.removeDefault(),
    deliveryCharge: chargeSchema,
    discount: discountSchema,
    advancePaid: z.number().int().min(0).max(MAX_ORDER_TOTAL),
  })
  .partial();
export type EditOrderInput = z.infer<typeof editOrderSchema>;

/** What the courier collects from the buyer. */
export function cashToCollect(order: { total: number; advancePaid: number }): number {
  return Math.max(0, order.total - order.advancePaid);
}
