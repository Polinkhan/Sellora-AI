import type { Language } from '@sellora/shared';
import type { Metadata } from 'next';
import { LegalPage } from '@/components/site/legal-page';
import { COPY } from '@/lib/site/copy';
import { TERMS } from '@/lib/site/legal';
import { siteMeta } from '@/lib/site/meta';

type Props = { params: Promise<{ lang: Language }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { lang } = await params;
  return siteMeta(lang, '/terms', COPY[lang].legal.terms, TERMS[lang].intro);
}

export default async function Page({ params }: Props) {
  const { lang } = await params;
  return <LegalPage lang={lang} path="/terms" title={COPY[lang].legal.terms} doc={TERMS[lang]} />;
}
