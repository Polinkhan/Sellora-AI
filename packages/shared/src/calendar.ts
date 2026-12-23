import { z } from 'zod';
import type { Language } from './schemas';

/**
 * The content calendar: which days get a post, and what is worth posting about.
 * Our own code picks the days. The AI picks the product and the idea for each.
 * Days are written as 2027-01-31 and always mean Dhaka.
 */

export type Occasion = {
  day: string;
  en: string;
  bn: string;
  /** Moved by the moon or a temple calendar, so it can be a day off. */
  about?: true;
  /** A day of mourning. No sales post goes out. */
  quiet?: true;
};

/** The same date every year. */
const YEARLY: Occasion[] = [
  { day: '01-01', en: 'New Year', bn: 'ইংরেজি নববর্ষ' },
  { day: '02-14', en: 'Pohela Falgun and Valentine’s Day', bn: 'পহেলা ফাল্গুন ও ভালোবাসা দিবস' },
  { day: '02-21', en: 'Language Martyrs’ Day', bn: 'শহীদ দিবস', quiet: true },
  { day: '03-08', en: 'Women’s Day', bn: 'নারী দিবস' },
  { day: '03-26', en: 'Independence Day', bn: 'স্বাধীনতা দিবস' },
  { day: '04-14', en: 'Pohela Boishakh', bn: 'পহেলা বৈশাখ' },
  { day: '11-11', en: '11.11 sale', bn: '১১.১১ সেল' },
  { day: '12-16', en: 'Victory Day', bn: 'বিজয় দিবস' },
  { day: '12-25', en: 'Christmas', bn: 'বড়দিন' },
];

/**
 * Dates that move. 2027 follows the government's list, 2028 is an estimate.
 * Add a year here once the government publishes its holidays, usually in November.
 */
const MOVING: Occasion[] = [
  { day: '2027-02-08', en: 'Ramadan begins', bn: 'রমজান শুরু', about: true },
  { day: '2027-03-10', en: 'Eid-ul-Fitr', bn: 'ঈদুল ফিতর', about: true },
  { day: '2027-05-09', en: 'Mother’s Day', bn: 'মা দিবস' },
  { day: '2027-05-17', en: 'Eid-ul-Azha', bn: 'ঈদুল আজহা', about: true },
  { day: '2027-06-20', en: 'Father’s Day', bn: 'বাবা দিবস' },
  { day: '2027-10-10', en: 'Durga Puja', bn: 'দুর্গাপূজা', about: true },
  { day: '2028-01-28', en: 'Ramadan begins', bn: 'রমজান শুরু', about: true },
  { day: '2028-02-27', en: 'Eid-ul-Fitr', bn: 'ঈদুল ফিতর', about: true },
  { day: '2028-05-06', en: 'Eid-ul-Azha', bn: 'ঈদুল আজহা', about: true },
  { day: '2028-05-14', en: 'Mother’s Day', bn: 'মা দিবস' },
  { day: '2028-06-18', en: 'Father’s Day', bn: 'বাবা দিবস' },
  { day: '2028-09-28', en: 'Durga Puja', bn: 'দুর্গাপূজা', about: true },
];

const DAY = 24 * 60 * 60_000;
/** The day this moment is in Dhaka. */
export const dhakaDay = (at: Date | number) => new Date(Number(at) + 6 * 60 * 60_000).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) => new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);
/** 0 = Sunday. */
export const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();
export const dhakaTime = (day: string, hour: number) => new Date(`${day}T${String(hour).padStart(2, '0')}:00:00+06:00`);

/** Special days from one day to another, both included. */
export function occasions(from: string, to: string): Occasion[] {
  const years = new Set([from.slice(0, 4), to.slice(0, 4)]);
  const yearly = [...years].flatMap((y) => YEARLY.map((o) => ({ ...o, day: `${y}-${o.day}` })));
  return [...yearly, ...MOVING].filter((o) => o.day >= from && o.day <= to).sort((a, b) => a.day.localeCompare(b.day));
}

export const PLAN_WEEKS = [1, 2, 4] as const;
export const POSTS_A_WEEK = [3, 5, 7] as const;
/** Which days of each seven get a post, so they are spread out. */
const SPREAD: Record<number, number[]> = { 3: [0, 2, 5], 5: [0, 1, 3, 4, 6], 7: [0, 1, 2, 3, 4, 5, 6] };

export type PlanDay = { day: string; /** What is coming in the next ten days, nearest first. */ near: (Occasion & { inDays: number })[] };

/** The days that get a post. Days of mourning are left out. */
export function planDays(start: string, weeks: number, perWeek: number): PlanDay[] {
  const quiet = new Set(occasions(start, addDays(start, weeks * 7)).filter((o) => o.quiet).map((o) => o.day));
  const days = Array.from({ length: weeks }, (_, w) => SPREAD[perWeek]!.map((d) => addDays(start, w * 7 + d))).flat();
  return days
    .filter((d) => !quiet.has(d))
    .map((day) => ({
      day,
      near: occasions(day, addDays(day, 10))
        .filter((o) => !o.quiet)
        .map((o) => ({ ...o, inDays: Math.round((Date.parse(o.day) - Date.parse(day)) / DAY) })),
    }));
}

/** Posts go out when buyers are awake, whatever a few late orders say. */
export const postHour = (busiest: number) => Math.min(22, Math.max(9, busiest));

export const calendarMonthSchema = z.object({ month: z.string().regex(/^20\d\d-(0[1-9]|1[0-2])$/, 'Choose a month.') });

export const scheduleAllSchema = z.object({ channelId: z.string().min(1).max(40), ids: z.array(z.string().min(1).max(40)).min(1).max(60) });
export type ScheduleAllInput = z.infer<typeof scheduleAllSchema>;

export const occasionName = (o: Occasion, language: Language) => o[language];
