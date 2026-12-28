import { expect, it } from 'vitest';
import { clockIn } from './clock';

it('tells the time in Dhaka', () => {
  expect(clockIn('2026-12-29T14:30:00Z', 'en')).toBe('8:30 pm');
  expect(clockIn('2026-12-29T14:30:00Z', 'bn')).toBe('রাত ৮:৩০');
  expect(clockIn('2026-12-28T18:05:00Z', 'bn')).toBe('রাত ১২:০৫');
  expect(clockIn('2026-12-29T05:00:00Z', 'bn')).toBe('সকাল ১১:০০');
});
