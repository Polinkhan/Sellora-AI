import { Anek_Bangla, Anek_Latin } from 'next/font/google';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { isLanguage } from '@/lib/site/copy';

// The family of the console: one drawing for both scripts. Shops choose their own fonts, so these load only here.
const latin = Anek_Latin({ subsets: ['latin'], variable: '--font-latin' });
const bangla = Anek_Bangla({ subsets: ['bengali'], variable: '--font-bangla' });

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  if (!isLanguage((await params).lang)) notFound();
  return <div data-font="site" className={`${latin.variable} ${bangla.variable}`}>{children}</div>;
}
