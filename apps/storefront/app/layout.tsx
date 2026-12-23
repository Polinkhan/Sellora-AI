import { Figtree, Noto_Sans_Bengali } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const figtree = Figtree({ subsets: ['latin'], variable: '--font-figtree' });
const bengali = Noto_Sans_Bengali({ subsets: ['bengali'], variable: '--font-bengali', preload: false });

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${figtree.variable} ${bengali.variable}`}>
      <body className="antialiased">{children}</body>
    </html>
  );
}
