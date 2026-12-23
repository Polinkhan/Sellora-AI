import { describe, expect, it } from 'vitest';
import {
  DISTRICTS,
  bestHour,
  canMoveOrder,
  checkSubdomain,
  createShopSchema,
  deliveryCharge,
  formatTaka,
  maskPhone,
  normalizeBdPhone,
  placeOrderSchema,
  suggestSubdomain,
  takaToPaisa,
  visitSource,
} from './index';

describe('normalizeBdPhone', () => {
  it.each([
    ['01712345678', '01712345678'],
    ['+8801712345678', '01712345678'],
    ['8801712345678', '01712345678'],
    ['017-1234 5678', '01712345678'],
    ['০১৭১২৩৪৫৬৭৮', '01712345678'],
  ])('accepts %s', (input, expected) => {
    expect(normalizeBdPhone(input)).toBe(expected);
  });

  it.each(['0171234567', '01212345678', '+441712345678', 'abc'])('rejects %s', (input) => {
    expect(normalizeBdPhone(input)).toBeNull();
  });

  it('masks the middle digits', () => {
    expect(maskPhone('01712345678')).toBe('01XXXXXX678');
  });
});

describe('subdomains', () => {
  it('suggests a clean subdomain from a shop name', () => {
    expect(suggestSubdomain('Rupkotha Fashion!')).toBe('rupkotha-fashion');
    expect(suggestSubdomain('  --Shop   99-- ')).toBe('shop-99');
  });

  it('flags reserved, short and malformed names', () => {
    expect(checkSubdomain('admin')).toBe('reserved');
    expect(checkSubdomain('ab')).toBe('too_short');
    expect(checkSubdomain('-bad')).toBe('invalid_characters');
    expect(checkSubdomain('a--b')).toBe('invalid_characters');
    expect(checkSubdomain('rupkotha')).toBeNull();
  });

  it('validates the create-shop input', () => {
    const ok = createShopSchema.safeParse({
      name: 'Rupkotha',
      subdomain: 'Rupkotha',
      category: 'clothing',
      sellerType: 'new',
    });
    expect(ok.success && ok.data.subdomain).toBe('rupkotha');
    expect(ok.success && ok.data.language).toBe('en');
    expect(
      createShopSchema.safeParse({ name: 'R', subdomain: 'www', category: 'x', sellerType: 'new' })
        .success,
    ).toBe(false);
  });
});

describe('money', () => {
  it('converts typed taka to paisa', () => {
    expect(takaToPaisa('1,250')).toBe(125000);
    expect(takaToPaisa('99.5')).toBe(9950);
    expect(takaToPaisa('19.99')).toBe(1999);
    expect(takaToPaisa('৫০০')).toBe(50000);
    expect(takaToPaisa('')).toBeNull();
    expect(takaToPaisa('-5')).toBeNull();
    expect(takaToPaisa('1.234')).toBeNull();
  });

  it('formats in English and Bangla', () => {
    expect(formatTaka(125000)).toBe('৳1,250');
    expect(formatTaka(9950)).toBe('৳99.50');
    expect(formatTaka(125000, 'bn')).toBe('৳১,২৫০');
  });
});

describe('delivery charge', () => {
  const rules = { deliveryInside: 6000, deliveryOutside: 12000, freeDeliveryMin: 200000 };

  it('depends on the district and the free-delivery limit', () => {
    expect(deliveryCharge(rules, 'dhaka-city', 100000)).toBe(6000);
    expect(deliveryCharge(rules, 'dhaka', 100000)).toBe(12000);
    expect(deliveryCharge(rules, 'sylhet', 199999)).toBe(12000);
    expect(deliveryCharge(rules, 'sylhet', 200000)).toBe(0);
    expect(deliveryCharge({ ...rules, freeDeliveryMin: null }, 'sylhet', 9_000_000)).toBe(12000);
  });

  it('lists 64 districts plus Dhaka city, without repeats', () => {
    expect(DISTRICTS).toHaveLength(65);
    expect(new Set(DISTRICTS.map((d) => d.id)).size).toBe(65);
  });
});

describe('orders', () => {
  it('only moves forward through allowed steps', () => {
    expect(canMoveOrder('new', 'confirmed')).toBe(true);
    expect(canMoveOrder('shipped', 'returned')).toBe(true);
    expect(canMoveOrder('new', 'delivered')).toBe(false);
    expect(canMoveOrder('cancelled', 'new')).toBe(false);
  });

  it('validates the order form', () => {
    const order = {
      name: 'Nadia Islam',
      phone: '+8801712345678',
      address: 'House 12, Road 5',
      area: 'Dhanmondi',
      district: 'dhaka-city',
      items: [{ productId: 'p1', quantity: 1 }],
      idempotencyKey: 'a-random-key-123456',
    };
    expect(placeOrderSchema.safeParse(order).success).toBe(true);
    expect(placeOrderSchema.safeParse({ ...order, district: 'paris' }).success).toBe(false);
    expect(placeOrderSchema.safeParse({ ...order, items: [] }).success).toBe(false);
    expect(
      placeOrderSchema.safeParse({ ...order, items: [{ productId: 'p1', quantity: 0 }] }).success,
    ).toBe(false);
  });
});

describe('reports', () => {
  it('reads where a visitor came from', () => {
    const at = 'https://rupkotha.sellora.ai/p/saree';
    expect(visitSource(`${at}?ref=abc1234&fbclid=x`, '')).toBe('facebook');
    expect(visitSource(at, 'https://l.facebook.com/l.php')).toBe('facebook');
    expect(visitSource(`${at}?ref=chat`, 'https://l.facebook.com/')).toBe('messenger');
    expect(visitSource(`${at}?utm_source=whatsapp`, '')).toBe('whatsapp');
    expect(visitSource(at, 'https://www.google.com.bd/')).toBe('search');
    expect(visitSource(at, 'https://notfacebook.com/')).toBe('other');
    expect(visitSource(at, 'https://rupkotha.sellora.ai/')).toBe('direct');
    expect(visitSource(at, '')).toBe('direct');
  });
  it('names the busiest hour only with enough orders', () => {
    const hours = Array.from({ length: 24 }, (_, h) => (h === 21 || h === 22 ? 20 : 1));
    expect(bestHour(hours)).toEqual({ hour: 21, known: true });
    expect(bestHour(hours.map(() => 0))).toEqual({ hour: 20, known: false });
  });
});
