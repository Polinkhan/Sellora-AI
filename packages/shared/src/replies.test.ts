import { describe, expect, it } from 'vitest';
import { asksForPerson, commentAnswer, commentIntent, wantsAnswer, wrongPrices } from './index';

describe('commentIntent', () => {
  it.each([
    ['price?', 'price'], ['PP', 'price'], ['দাম কত', 'price'], ['Koto taka vai', 'price'], ['prize plz', 'price'],
    ['ডেলিভারি চার্জ কত?', 'delivery'], ['Delivery charge?', 'delivery'], ['কুরিয়ারে দেন?', 'delivery'],
    ['এটা কি স্টকে আছে', 'stock'], ['available?', 'stock'],
    ['আমি একটা নিবো', 'order'], ['kivabe order korbo', 'order'], ['লিংক দেন', 'order'],
  ])('%s asks for the %s', (text, intent) => expect(commentIntent(text)).toBe(intent));

  it.each(['খুব সুন্দর', 'Nice', '', 'দাম নিয়ে পণ্য দেয় নাই, প্রতারক', 'price beshi, kapor kharap', 'Refund koto dine pabo', 'আমার অর্ডার এখনো পাইনি', '👍'])('leaves "%s" to a person', (text) => expect(commentIntent(text)).toBeNull());
});

describe('commentAnswer', () => {
  const about = { product: 'Cotton saree', price: 145_000, priceTo: null, soldOut: false, inside: 6000, outside: 12_000, freeFrom: null, link: 'https://x.sellora.ai/p/saree?ref=abcdef1' };
  it('always gives the link and only true amounts', () => {
    for (const language of ['bn', 'en'] as const) {
      for (const intent of ['price', 'delivery', 'stock', 'order'] as const) {
        for (const inPrivate of [false, true]) {
          const text = commentAnswer(intent, about, language, 1, inPrivate);
          expect(text).toContain(about.link);
          expect(wrongPrices(text, [145_000, 6000, 12_000])).toEqual([]);
        }
      }
    }
  });
  it('gives a range when options differ in price', () => expect(commentAnswer('price', { ...about, priceTo: 160_000 }, 'en', 0)).toContain('৳1,450 to ৳1,600'));
  it('says when it is sold out, and words it differently', () => {
    expect(commentAnswer('price', { ...about, soldOut: true }, 'en', 0)).toContain('sold out');
    expect(new Set([0, 1, 2].map((seed) => commentAnswer('price', about, 'bn', seed))).size).toBe(3);
  });
});

it('keeps praise out of the list of questions', () => {
  expect(wantsAnswer('Nice')).toBe(false);
  expect(wantsAnswer('আমার অর্ডার এখনো পাইনি')).toBe(true);
  expect(wantsAnswer('হাতা কেমন')).toBe(true);
});

it('knows when someone asks for a person', () => {
  expect(asksForPerson('মানুষ')).toBe(true);
  expect(asksForPerson('Person.')).toBe(true);
  expect(asksForPerson('Is this for one person?')).toBe(false);
});
