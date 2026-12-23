import type { Language } from '@sellora/shared';
import type { Metadata } from 'next';
import { COPY, SITE_URL, sitePath } from './copy';

/** Title, description and the address of the same page in the other language. */
export function siteMeta(lang: Language, path: string, title?: string, description?: string): Metadata {
  const t = COPY[lang];
  const full = title ? `${title} | Sellora AI` : t.title;
  const text = description ?? t.description;
  return {
    metadataBase: new URL(SITE_URL),
    title: full,
    description: text,
    alternates: { canonical: sitePath(lang, path), languages: { en: sitePath('en', path), bn: sitePath('bn', path) } },
    openGraph: { title: full, description: text, url: sitePath(lang, path), siteName: 'Sellora AI', locale: lang === 'bn' ? 'bn_BD' : 'en_US', type: 'website' },
  };
}
