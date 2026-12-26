import type { Language } from '@sellora/shared';
import { COPY, SUPPORT } from '@/lib/site/copy';

/** Shows nothing until a support address is set. */
export function Contact({ lang }: { lang: Language }) {
  const t = COPY[lang].help;
  if (!SUPPORT.email && !SUPPORT.phone) return null;
  return (
    <section className="mt-14 border-t border-line pt-8">
      <h2 className="text-xl font-semibold tracking-tight">{t.contact}</h2>
      {SUPPORT.email && <p className="mt-2">{t.write} <a href={`mailto:${SUPPORT.email}`} className="font-semibold text-brand hover:underline">{SUPPORT.email}</a></p>}
      {SUPPORT.phone && <p className="mt-2">{t.call} <a href={`tel:${SUPPORT.phone}`} className="font-semibold text-brand hover:underline">{SUPPORT.phone}</a></p>}
    </section>
  );
}
