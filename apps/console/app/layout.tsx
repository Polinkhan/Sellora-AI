import type { Metadata } from 'next';
import { Anek_Bangla, Anek_Latin } from 'next/font/google';
import type { ReactNode } from 'react';
import { LanguageProvider } from '@/lib/i18n';
import './globals.css';

// One type family drawn for both scripts, so Bangla and English look like one voice.
const latin = Anek_Latin({ subsets: ['latin'], variable: '--font-latin' });
const bangla = Anek_Bangla({ subsets: ['bengali'], variable: '--font-bangla' });

export const metadata: Metadata = {
  title: 'Sellora AI',
  description: 'Turn one product photo into a shop that sells on Facebook.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${latin.variable} ${bangla.variable}`}>
      <body className="font-sans"><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
