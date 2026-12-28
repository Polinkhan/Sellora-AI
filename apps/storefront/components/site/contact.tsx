import type { Language } from '@sellora/shared';
import { COPY, SUPPORT } from '@/lib/site/copy';

/** Shows nothing until a support address is set. */
export function Contact({ lang }: { lang: Language }) {
  const t = COPY[lang].help;
  if (!SUPPORT.email && !SUPPORT.phone) return null;
  return (
    <section className="mt-20">
      <h2 className="display text-[1.75rem]">{t.contact}</h2>
      {SUPPORT.email && <p className="mt-3 text-[17px]">{t.write} <a href={`mailto:${SUPPORT.email}`} className="font-medium text-brand hover:underline">{SUPPORT.email}</a></p>}
      {SUPPORT.phone && <p className="mt-2 text-[17px]">{t.call} <a href={`tel:${SUPPORT.phone}`} className="font-medium text-brand hover:underline">{SUPPORT.phone}</a></p>}
    </section>
  );
}
