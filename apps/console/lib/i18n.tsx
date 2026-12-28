'use client';

import { districtName, formatTaka as takaIn, type Language } from '@sellora/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { bn } from './bn';

export type Translate = (text: string, values?: Record<string, string | number>) => string;

/**
 * English text is the key: t('Save'). lib/bn.ts holds the Bangla. A missing translation shows
 * the English, and `pnpm --filter @sellora/console i18n` lists every one that is missing.
 */
export function translate(language: Language, text: string, values?: Record<string, string | number>): string {
  if (language !== 'bn') return fill('en', text, values);
  const found = bn[text];
  if (found !== undefined || values) return fill(found === undefined ? 'en' : 'bn', found ?? text, values);
  return fromPattern(text) ?? text;
}

const numberIn = (language: Language, n: number) => n.toLocaleString(language === 'bn' ? 'bn-BD' : 'en-IN');
const fill = (language: Language, text: string, values?: Record<string, string | number>) =>
  values ? text.replace(/\{(\w+)\}/g, (_, key: string) => (typeof values[key] === 'number' ? numberIn(language, values[key]) : (values[key] ?? ''))) : text;

let patterns: { match: RegExp; to: string }[] | undefined;
/** Messages from the API arrive with their numbers and names filled in: "Change {0}: {1}". */
function fromPattern(text: string): string | null {
  if (!/[a-z]{3}/.test(text)) return null;
  patterns ??= Object.entries(bn)
    .filter(([key]) => key.includes('{0}'))
    // The longest first, so a short pattern doesn't swallow a more exact one.
    .sort(([a], [b]) => b.length - a.length)
    .map(([key, to]) => ({ match: new RegExp(`^${key.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '(.+?)')}$`, 's'), to }));
  for (const { match, to } of patterns) {
    const parts = match.exec(text);
    if (parts) return to.replace(/\{(\d)\}/g, (_, i: string) => {
      const part = parts[Number(i) + 1] ?? '';
      return /^\d{1,6}$/.test(part) ? numberIn('bn', Number(part)) : translate('bn', part);
    });
  }
  return null;
}

/** The language on screen, for dates written outside a component. */
let shown: Language = 'en';
const date = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(shown === 'bn' ? 'bn-BD' : 'en-GB', { timeZone: 'Asia/Dhaka', ...options });
/** 8:30 pm. Bangla names the part of the day instead: রাত ৮:৩০. */
export function clock(iso: string): string {
  if (shown !== 'bn') return date(iso, { hour: 'numeric', minute: '2-digit', hour12: true });
  const hour = Number(new Date(iso).toLocaleString('en-GB', { timeZone: 'Asia/Dhaka', hour: '2-digit', hour12: false }));
  const part = hour < 4 ? 'রাত' : hour < 6 ? 'ভোর' : hour < 12 ? 'সকাল' : hour < 15 ? 'দুপুর' : hour < 18 ? 'বিকেল' : hour < 20 ? 'সন্ধ্যা' : 'রাত';
  return `${part} ${date(iso, { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s*[AP]M$/i, '')}`;
}
/** On the hour, from 0 to 23. */
export const hourOfDay = (hour: number) => clock(`2027-01-01T${String(hour % 24).padStart(2, '0')}:00:00+06:00`);
export const dateTime = (iso: string) => `${date(iso, { day: 'numeric', month: shown === 'bn' ? 'long' : 'short' })}, ${clock(iso)}`;
export const formatTaka = (paisa: number) => takaIn(paisa, shown);
export const formatNumber = (n: number) => numberIn(shown, n);
export const placeName = (district: string) => districtName(district, shown);
/** "2026-12-24", a day in Dhaka: 24 Dec. */
export const shortDay = (day: string) => date(`${day}T06:00:00Z`, { day: 'numeric', month: shown === 'bn' ? 'long' : 'short' });
export const longDay = (iso: string) => date(iso, { day: 'numeric', month: 'long', year: 'numeric' });

export const weekday = (iso: string) => date(iso, { weekday: 'long', day: 'numeric', month: 'long' });

type Current = { language: Language; setLanguage: (l: Language) => void };
const LanguageContext = createContext<Current>({ language: 'en', setLanguage: () => undefined });
const KEY = 'sellora-language';

/** The console's language: the seller's own choice, separate from the language of their shop. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, set] = useState<Language>('en');
  shown = language;
  const setLanguage = useCallback((l: Language) => {
    set(l);
    document.documentElement.lang = l;
    localStorage.setItem(KEY, l);
  }, []);
  // Known before signing in, so the sign-up page can already be in Bangla.
  useEffect(() => {
    // The Bangla website links here with ?lang=bn.
    const asked = new URLSearchParams(window.location.search).get('lang');
    if (asked === 'bn' || asked === 'en') setLanguage(asked);
    else if (localStorage.getItem(KEY) === 'bn') setLanguage('bn');
  }, [setLanguage]);
  const value = useMemo(() => ({ language, setLanguage }), [language, setLanguage]);
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export const useLanguage = () => useContext(LanguageContext);

export function useT(): Translate {
  const { language } = useLanguage();
  return useCallback((text, values) => translate(language, text, values), [language]);
}
