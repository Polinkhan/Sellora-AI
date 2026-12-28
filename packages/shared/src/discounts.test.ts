import { describe, expect, it } from 'vitest';
import { cleanCode, createDiscountSchema, discountAmount, profitOf, readProductSheet } from './index';

describe('promo codes', () => {
  it('reads codes the way buyers type them', () => {
    expect(cleanCode(' eid 10 ')).toBe('EID10');
    expect(cleanCode('Eid-10')).toBe('EID10');
    expect(createDiscountSchema.safeParse({ code: 'ঈদ১০', kind: 'percent', value: 10 }).success).toBe(false);
    expect(createDiscountSchema.safeParse({ code: 'EID10', kind: 'percent', value: 95 }).success).toBe(false);
    expect(createDiscountSchema.safeParse({ code: 'EID10', kind: 'amount', value: 0 }).success).toBe(false);
    expect(createDiscountSchema.parse({ code: 'free del', kind: 'delivery' })).toMatchObject({ code: 'FREEDEL', oncePerBuyer: true, maxUses: null });
  });

  it('takes off whole taka, and never more than the products cost', () => {
    expect(discountAmount({ kind: 'percent', value: 10, minSubtotal: 0 }, 129_900, 7000)).toBe(12_900);
    expect(discountAmount({ kind: 'amount', value: 50_000, minSubtotal: 0 }, 30_000, 7000)).toBe(30_000);
    expect(discountAmount({ kind: 'delivery', value: 0, minSubtotal: 0 }, 30_000, 7000)).toBe(7000);
    expect(discountAmount({ kind: 'amount', value: 50_000, minSubtotal: 100_000 }, 99_900, 7000)).toBe(0);
  });
});

describe('profit', () => {
  it('is what stays after the products, the courier and the discounts', () => {
    expect(profitOf({ delivered: 2, returned: 1, products: 300_000, delivery: 14_000, discounts: 10_000, cost: 180_000, courier: 21_000, unknown: 0 })).toBe(103_000);
  });

  it('reads the cost column of a sheet', () => {
    expect(readProductSheet('Name,Price,Buying price\nMug,200,120').products[0]).toMatchObject({ price: 20_000, cost: 12_000 });
    expect(readProductSheet('Name,Price,Cost\nMug,200,cheap').problems).toEqual([{ row: 2, message: 'Check the cost of Mug.' }]);
  });
});
