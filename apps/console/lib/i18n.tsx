'use client';

import { districtName, type Language } from '@sellora/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { bn } from './bn';

export type Translate = (text: string, values?: Record<string, string | number>) => string;

/**
 * English text is the key: t('Save'). lib/bn.ts holds the Bangla. A missing translation shows
 * the English, and `pnpm --filter @sellora/console i18n` lists every one that is missing.
 */
export function translate(language: Language, text: string, values?: Record<string, string | number>): string {
  if (language !== 'bn') return fill(text, values);
  const found = bn[text];
  if (found !== undefined || values) return fill(found ?? text, values);
  return fromPattern(text) ?? text;
}

const fill = (text: string, values?: Record<string, string | number>) => (values ? text.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? '')) : text);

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
    if (parts) return to.replace(/\{(\d)\}/g, (_, i: string) => translate('bn', parts[Number(i) + 1] ?? ''));
  }
  return null;
}

/** The language on screen, for dates written outside a component. */
let shown: Language = 'en';
const date = (iso: string, options: Intl.DateTimeFormatOptions) => new Date(iso).toLocaleString(shown === 'bn' ? 'bn-BD' : 'en-GB', { timeZone: 'Asia/Dhaka', ...options });
export const dateTime = (iso: string) => date(iso, { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true });
export const placeName = (district: string) => districtName(district, shown);
export const longDay = (iso: string) => date(iso, { day: 'numeric', month: 'long', year: 'numeric' });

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
