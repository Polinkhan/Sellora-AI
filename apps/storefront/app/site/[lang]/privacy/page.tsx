import type { Language } from '@sellora/shared';
import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/legal-page';
import { COPY } from '@/lib/site/copy';
import { PRIVACY } from '@/lib/site/legal';
import { siteMeta } from '@/lib/site/meta';

type Props = { params: Promise<{ lang: Language }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return siteMeta(lang, '/privacy', COPY[lang].legal.privacy, PRIVACY[lang].intro);
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  return <LegalPage lang={lang} path="/privacy" title={COPY[lang].legal.privacy} doc={PRIVACY[lang]} />;
}
