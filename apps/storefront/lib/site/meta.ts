import type { Language } from '@sellora/shared';
import type { Metadata } from 'next';
import apple from '@/app/site/media/apple-icon.png';
import icon from '@/app/site/media/icon.svg';
import share from '@/app/site/media/share.jpg';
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
    icons: { icon: { url: icon.src, type: 'image/svg+xml' }, apple: apple.src },
    alternates: { canonical: sitePath(lang, path), languages: { en: sitePath('en', path), bn: sitePath('bn', path) } },
    openGraph: { title: full, description: text, url: sitePath(lang, path), siteName: 'Sellora AI', locale: lang === 'bn' ? 'bn_BD' : 'en_US', type: 'website', images: [{ url: share.src, width: share.width, height: share.height }] },
    twitter: { card: 'summary_large_image' },
  };
}
