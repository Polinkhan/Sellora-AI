import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ReportForm } from '@/components/report-form';
import { ShopFrame } from '@/components/shop-frame';
import { getShop } from '@/lib/api';
import { textFor } from '@/lib/text';

type Props = { params: Promise<{ shop: string }> };

export const metadata: Metadata = { title: 'Report', robots: { index: false } };

export default async function ReportPage({ params }: Props) {
  const shop = await getShop((await params).shop);
  if (!shop) notFound();
  const t = textFor(shop.language);
  return (
    <ShopFrame shop={shop}>
      <div className="mx-auto max-w-lg px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="text-3xl font-semibold tracking-[-0.03em]">{t.report}</h1>
        <p className="mt-3 text-slate">{t.reportText}</p>
        <ReportForm subdomain={shop.subdomain} language={shop.language} />
      </div>
    </ShopFrame>
  );
}
