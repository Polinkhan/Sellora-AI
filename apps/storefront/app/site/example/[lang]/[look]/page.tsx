import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { NoLinks } from '@/components/no-links';
import { Sections } from '@/components/sections';
import { ShopFrame } from '@/components/shop-frame';
import { isLanguage } from '@/lib/site/copy';
import { examplePage, isLook } from '@/lib/site/example';

export const metadata: Metadata = { title: 'Sample shop', robots: { index: false } };

/** A sample page for the phone on the landing page, drawn by the same code as real shops. */
export default async function ExamplePage({ params }: { params: Promise<{ lang: string; look: string }> }) {
  const { lang, look } = await params;
  if (!isLanguage(lang) || !isLook(look)) notFound();
  const { spec, data } = examplePage(look, lang);
  return (
    <NoLinks>
      <ShopFrame shop={data.shop} theme={spec.theme} preview>
        <Sections spec={spec} data={data} />
      </ShopFrame>
    </NoLinks>
  );
}
