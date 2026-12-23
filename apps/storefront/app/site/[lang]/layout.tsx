import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { isLanguage } from '@/lib/site/copy';

export default async function SiteLayout({ children, params }: { children: ReactNode; params: Promise<{ lang: string }> }) {
  if (!isLanguage((await params).lang)) notFound();
  return children;
}
