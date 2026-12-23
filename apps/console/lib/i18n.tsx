'use client';

import type { Language } from '@sellora/shared';
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { bn } from './bn';

export type Translate = (text: string, values?: Record<string, string | number>) => string;

/**
 * English text is the key: t('Save'). lib/bn.ts holds the Bangla. A missing translation shows
 * the English, and `pnpm --filter @sellora/console i18n` lists every one that is missing.
 */
export function translate(language: Language, text: string, values?: Record<string, string | number>): string {
  const found = language === 'bn' ? (bn[text] ?? text) : text;
  return values ? found.replace(/\{(\w+)\}/g, (_, key: string) => String(values[key] ?? '')) : found;
}

type Current = { language: Language; setLanguage: (l: Language) => void };
const LanguageContext = createContext<Current>({ language: 'en', setLanguage: () => undefined });
const KEY = 'sellora-language';

/** The console's language: the seller's own choice, separate from the language of their shop. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, set] = useState<Language>('en');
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
