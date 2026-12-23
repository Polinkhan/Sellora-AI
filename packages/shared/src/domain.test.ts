import { describe, expect, it } from 'vitest';
import { boughtName, shopHost } from './domain';

describe('own domains', () => {
  it.each([
    ['rupkotha.com', 'www.rupkotha.com'],
    [' https://WWW.Rupkotha.com/shop?x=1 ', 'www.rupkotha.com'],
    ['rupkotha.com.bd', 'www.rupkotha.com.bd'],
    ['shop.rupkotha.com', 'shop.rupkotha.com'],
    ['rupkotha', null],
    ['127.0.0.1', null],
    ['localhost:3001', null],
    ['rup kotha.com', null],
    ['-bad.com', null],
  ])('%s → %s', (typed, host) => expect(shopHost(typed)).toBe(host));

  it('knows the bought name', () => {
    expect(boughtName('www.rupkotha.com')).toBe('rupkotha.com');
    expect(boughtName('shop.rupkotha.com.bd')).toBe('rupkotha.com.bd');
  });
});
