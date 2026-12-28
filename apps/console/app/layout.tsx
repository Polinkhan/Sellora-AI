import { THEME_SCRIPT } from '@sellora/ui';
import type { Metadata, Viewport } from 'next';
import { Inter, Noto_Sans_Bengali } from 'next/font/google';
import type { ReactNode } from 'react';
import { LanguageProvider } from '@/lib/i18n';
import './globals.css';

// Inter with its display cut for large type; Bangla letters fall through to Noto.
const latin = Inter({ subsets: ['latin'], axes: ['opsz'], variable: '--font-latin' });
const bangla = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bangla' });

export const metadata: Metadata = {
  title: 'Sellora AI',
  description: 'Turn one product photo into a shop that sells on Facebook.',
};
export const viewport: Viewport = {
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#f5f5f7' },
    { media: '(prefers-color-scheme: dark)', color: '#000000' },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${bangla.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body className="font-sans"><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
