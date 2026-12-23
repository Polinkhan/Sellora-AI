import { describe, expect, it } from 'vitest';
import { addDays, calendarStart, creditCost, dhakaDay, dhakaTime, occasions, planDays, postHour, startAiJobSchema } from './index';

describe('content calendar', () => {
  it('counts days in Dhaka', () => {
    expect(dhakaDay(Date.parse('2026-12-31T18:30:00Z'))).toBe('2027-01-01');
    expect(calendarStart(Date.parse('2026-12-31T18:30:00Z'))).toBe('2027-01-02');
    expect(dhakaTime('2027-01-01', 20).toISOString()).toBe('2027-01-01T14:00:00.000Z');
    expect(addDays('2028-02-28', 2)).toBe('2028-03-01');
  });
  it('knows the special days, also across a new year', () => {
    expect(occasions('2026-12-20', '2027-01-05').map((o) => o.day)).toEqual(['2026-12-25', '2027-01-01']);
    expect(occasions('2027-03-01', '2027-03-31').map((o) => o.en)).toEqual(['Women’s Day', 'Eid-ul-Fitr', 'Independence Day']);
  });
  it('spreads posts over the weeks', () => {
    expect(planDays('2027-01-02', 2, 3).map((d) => d.day)).toEqual(['2027-01-02', '2027-01-04', '2027-01-07', '2027-01-09', '2027-01-11', '2027-01-14']);
    expect(planDays('2027-01-02', 4, 7)).toHaveLength(28);
    expect(planDays('2027-03-08', 1, 3)[0]!.near.map((o) => [o.en, o.inDays])).toEqual([['Women’s Day', 0], ['Eid-ul-Fitr', 2]]);
  });
  it('sells nothing on the day of mourning, and does not charge for it', () => {
    expect(planDays('2027-02-20', 1, 7).map((d) => d.day)).not.toContain('2027-02-21');
    const feb = Date.parse('2027-02-19T06:00:00Z');
    expect(creditCost({ type: 'calendar', weeks: 1, perWeek: 7 }, feb)).toBe(30);
    expect(creditCost({ type: 'posts' })).toBe(15);
  });
  it('keeps posts out of the night', () => {
    expect([postHour(2), postHour(21), postHour(23)]).toEqual([9, 21, 22]);
  });
  it('takes only the offered lengths', () => {
    const job = { requestId: '00000000-0000-4000-8000-000000000000', type: 'calendar', weeks: 2, perWeek: 5, language: 'bn' };
    expect(startAiJobSchema.safeParse(job).success).toBe(true);
    expect(startAiJobSchema.safeParse({ ...job, weeks: 52 }).success).toBe(false);
  });
});
