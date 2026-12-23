import type { Metadata } from 'next';
import { Figtree } from 'next/font/google';
import type { ReactNode } from 'react';
import { LanguageProvider } from '@/lib/i18n';
import './globals.css';

const figtree = Figtree({ subsets: ['latin'], variable: '--font-figtree' });

export const metadata: Metadata = {
  title: 'Sellora AI',
  description: 'Turn one product photo into a shop that sells on Facebook.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={figtree.variable}>
      <body className="font-sans antialiased"><LanguageProvider>{children}</LanguageProvider></body>
    </html>
  );
}
