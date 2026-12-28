import { THEME_SCRIPT } from '@sellora/ui';
import type { Metadata } from 'next';
import { Inter, Noto_Sans_Bengali } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const latin = Inter({ subsets: ['latin'], axes: ['opsz'], variable: '--font-latin' });
const bangla = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bangla', preload: false });

export const metadata: Metadata = { title: 'Sellora AI admin', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${bangla.variable}`} suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} /></head>
      <body className="font-sans">{children}</body>
    </html>
  );
}
