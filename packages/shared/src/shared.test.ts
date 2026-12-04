import { describe, expect, it } from 'vitest';
import { checkSubdomain, createShopSchema, maskPhone, normalizeBdPhone, suggestSubdomain } from './index';

describe('normalizeBdPhone', () => {
  it.each([
    ['01712345678', '01712345678'],
    ['+8801712345678', '01712345678'],
    ['8801712345678', '01712345678'],
    ['017-1234 5678', '01712345678'],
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
    const ok = createShopSchema.safeParse({ name: 'Rupkotha', subdomain: 'Rupkotha', category: 'clothing', sellerType: 'new' });
    expect(ok.success && ok.data.subdomain).toBe('rupkotha');
    expect(ok.success && ok.data.language).toBe('en');
    expect(createShopSchema.safeParse({ name: 'R', subdomain: 'www', category: 'x', sellerType: 'new' }).success).toBe(false);
  });
});
