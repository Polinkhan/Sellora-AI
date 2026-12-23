import { describe, expect, it } from 'vitest';
import { addMonths, dhakaMonth, dhakaMonthStart, quote, type SubscriptionState } from './billing';

const at = (s: string) => new Date(`${s}T12:00:00+06:00`);
const sub = (change: Partial<SubscriptionState> = {}): SubscriptionState => ({ plan: 'starter', status: 'active', cycle: 'monthly', periodStart: at('2026-06-01'), periodEnd: at('2026-07-01'), paid: 99_900, ...change });

describe('addMonths', () => {
  it('keeps the day, or takes the last one of a shorter month', () => {
    expect(addMonths(at('2026-01-31'), 1)).toEqual(at('2026-02-28'));
    expect(addMonths(at('2026-12-15'), 1)).toEqual(at('2027-01-15'));
    expect(addMonths(at('2028-02-29'), 12)).toEqual(at('2029-02-28'));
  });
  it('counts days in Dhaka', () => {
    // Still 31 January in London, already 1 February in Dhaka.
    expect(addMonths(new Date('2026-01-31T19:00:00Z'), 1)).toEqual(new Date('2026-02-28T19:00:00Z'));
    expect(dhakaMonth(new Date('2026-01-31T19:00:00Z'))).toBe('2026-02');
    expect(dhakaMonthStart(new Date('2026-01-31T19:00:00Z'))).toEqual(new Date('2026-01-31T18:00:00Z'));
  });
});

describe('quote', () => {
  it('keeps the trial days that are left', () => {
    expect(quote(sub({ status: 'trial', paid: 0, periodEnd: at('2026-06-15') }), 'growth', 'monthly', at('2026-06-10'))).toMatchObject({ action: 'start', amount: 199_900, periodEnd: at('2026-07-15') });
  });
  it('counts grace days as used, and starts a paused shop today', () => {
    expect(quote(sub({ status: 'grace' }), 'basic', 'monthly', at('2026-07-05'))).toMatchObject({ amount: 49_900, periodEnd: at('2026-08-01') });
    expect(quote(sub({ status: 'expired' }), 'starter', 'yearly', at('2026-08-20'))).toMatchObject({ amount: 999_000, periodEnd: at('2027-08-20') });
  });
  it('adds a renewal to the end, but not without limit', () => {
    expect(quote(sub(), 'starter', 'monthly', at('2026-06-10'))).toMatchObject({ action: 'renew', amount: 99_900, periodEnd: at('2026-08-01') });
    expect(quote(sub({ periodEnd: at('2027-07-10') }), 'starter', 'monthly', at('2026-06-10'))).toEqual({ action: 'none', why: 'prepaid' });
  });
  it('takes the unused part off an upgrade', () => {
    // Half of June is left: half of 999.
    expect(quote(sub(), 'growth', 'monthly', at('2026-06-16'))).toMatchObject({ action: 'upgrade', discount: 50_000, amount: 149_900, periodEnd: at('2026-07-16') });
    expect(quote(sub({ cycle: 'yearly', paid: 999_000, periodEnd: at('2027-06-01') }), 'growth', 'monthly', at('2026-06-16'))).toEqual({ action: 'none', why: 'use_yearly' });
  });
  it('leaves a smaller plan for the next period', () => {
    expect(quote(sub(), 'basic', 'monthly', at('2026-06-16'))).toEqual({ action: 'later', from: at('2026-07-01') });
  });
});
