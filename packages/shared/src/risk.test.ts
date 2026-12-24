import { describe, expect, it } from 'vitest';
import { blockSchema, isBlocked, needsCode, scoreOrder, storefrontOrderSchema, successRate, type RiskSignals } from './index';

const clean: RiskSignals = {
  blocked: false,
  bot: false,
  unchecked: false,
  elapsedMs: 45_000,
  sameProductToday: false,
  ordersToday: 1,
  here: { delivered: 0, returned: 0 },
  everywhere: { delivered: 0, returned: 0 },
  phoneVerified: false,
};
const score = (s: Partial<RiskSignals>) => scoreOrder({ ...clean, ...s });

describe('scoreOrder', () => {
  it('trusts a first-time buyer', () => {
    expect(score({})).toEqual({ level: 'low', reasons: [] });
    expect(score({ elapsedMs: null }).level).toBe('low');
  });

  it('asks for a look at one weak signal and warns on a strong one', () => {
    expect(score({ sameProductToday: true })).toEqual({ level: 'medium', reasons: ['duplicate'] });
    expect(score({ elapsedMs: 900 })).toEqual({ level: 'medium', reasons: ['rushed'] });
    expect(score({ unchecked: true })).toEqual({ level: 'medium', reasons: ['unchecked'] });
    expect(score({ bot: true }).level).toBe('high');
    expect(score({ sameProductToday: true, ordersToday: 3 }).level).toBe('high');
  });

  it('weighs returns against deliveries', () => {
    expect(score({ here: { delivered: 9, returned: 1 } }).level).toBe('low');
    expect(score({ here: { delivered: 1, returned: 1 } })).toEqual({ level: 'medium', reasons: ['returned_here'] });
    expect(score({ here: { delivered: 1, returned: 3 } })).toEqual({ level: 'high', reasons: ['refused_here'] });
  });

  it('uses other shops only with enough history', () => {
    expect(score({ everywhere: { delivered: 0, returned: 2 } }).level).toBe('low');
    expect(score({ everywhere: { delivered: 2, returned: 1 } })).toEqual({ level: 'medium', reasons: ['mixed_elsewhere'] });
    expect(score({ everywhere: { delivered: 1, returned: 4 } })).toEqual({ level: 'high', reasons: ['refused_elsewhere'] });
    expect(score({ everywhere: { delivered: 8, returned: 2 } }).level).toBe('low');
  });

  it('gives credit to loyal and verified buyers, but never past the blocklist', () => {
    expect(score({ sameProductToday: true, here: { delivered: 4, returned: 0 } }).level).toBe('low');
    expect(score({ sameProductToday: true, phoneVerified: true }).level).toBe('low');
    expect(score({ blocked: true, phoneVerified: true, here: { delivered: 9, returned: 0 } }).level).toBe('high');
  });
});

describe('rules', () => {
  it('decides when a code is needed', () => {
    expect(needsCode({ verifyMode: 'off', verifyAbove: 100 }, 'high', 500000)).toBe(false);
    expect(needsCode({ verifyMode: 'all', verifyAbove: null }, 'low', 100)).toBe(true);
    expect(needsCode({ verifyMode: 'risky', verifyAbove: null }, 'low', 500000)).toBe(false);
    expect(needsCode({ verifyMode: 'risky', verifyAbove: null }, 'medium', 100)).toBe(true);
    expect(needsCode({ verifyMode: 'risky', verifyAbove: 300000 }, 'low', 300000)).toBe(true);
  });

  it('cleans and matches blocklist entries', () => {
    expect(blockSchema.parse({ kind: 'phone', value: '+880 1711-111111' }).value).toBe('01711111111');
    expect(blockSchema.safeParse({ kind: 'phone', value: '123' }).success).toBe(false);
    const order = { phone: '01711111111', district: 'dhaka-city', area: 'Mirpur 10' };
    expect(isBlocked([blockSchema.parse({ kind: 'area', value: 'MIRPUR' })], order)).toBe(true);
    expect(isBlocked([blockSchema.parse({ kind: 'district', value: 'dhaka' })], order)).toBe(false);
    expect(isBlocked([blockSchema.parse({ kind: 'phone', value: '01711111112' })], order)).toBe(false);
  });

  it('shows a success rate only with enough orders', () => {
    expect(successRate({ delivered: 1, returned: 1 })).toBeNull();
    expect(successRate({ delivered: 7, returned: 2 })).toBe(78);
  });

  it('never refuses an order over a broken timer', () => {
    const order = { name: 'Nadia', phone: '01711111111', address: 'House 1', area: 'Uttara', district: 'dhaka-city', items: [{ productId: 'p', quantity: 1 }], idempotencyKey: 'x'.repeat(20) };
    expect(storefrontOrderSchema.parse({ ...order, elapsedMs: -5 }).elapsedMs).toBeNull();
    expect(storefrontOrderSchema.parse(order).extra).toBe('');
    expect(storefrontOrderSchema.parse({ ...order, human: 'x'.repeat(5000) }).human).toBe('');
  });
});
