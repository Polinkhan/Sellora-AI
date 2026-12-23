import { describe, expect, it } from 'vitest';
import { policyProblems, startAiJobSchema, wrongPrices } from './ai';

describe('policyProblems', () => {
  it.each(['100% guaranteed results', '১০০% গ্যারান্টি', '৭ দিনে ফর্সা', 'cures acne fast', 'নতুন ভেপ এসেছে'])('flags %s', (text) => {
    expect(policyProblems(text)).not.toEqual([]);
  });
  it.each(['100% cotton saree', '১০০% সুতি', 'পেমেন্ট ব্যবস্থা', '7 days return', 'মদিনার খেজুর'])('allows %s', (text) => {
    expect(policyProblems(text)).toEqual([]);
  });
});

describe('wrongPrices', () => {
  it('reads Bangla and English amounts', () => {
    expect(wrongPrices('দাম ৳১,৫০০, ডেলিভারি ৬০ টাকা', [150000, 6000])).toEqual([]);
    expect(wrongPrices('Only Tk 1,200! Was ৳1500', [150000])).toEqual(['Tk 1,200']);
    expect(wrongPrices('size 42, 500 ml', [])).toEqual([]);
  });
});

it('refuses AI work on sections that need a real buyer', () => {
  const section = { id: 'a', type: 'reviews', variant: 'cards', props: {} };
  expect(startAiJobSchema.safeParse({ requestId: crypto.randomUUID(), type: 'section', key: 'home', section, language: 'bn' }).success).toBe(false);
});
