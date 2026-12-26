import type { Metadata } from 'next';
import { Anek_Bangla, Anek_Latin } from 'next/font/google';
import type { ReactNode } from 'react';
import './globals.css';

const latin = Anek_Latin({ subsets: ['latin'], variable: '--font-latin' });
const bangla = Anek_Bangla({ subsets: ['bengali'], variable: '--font-bangla', preload: false });

export const metadata: Metadata = { title: 'Sellora AI admin', robots: { index: false, follow: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${bangla.variable}`}>
      <body className="font-sans">{children}</body>
    </html>
  );
}
