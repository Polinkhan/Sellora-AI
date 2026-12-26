import type { Language } from '@sellora/shared';
import { localDigits, textFor } from '@/lib/text';

export function Quantity({ value, max, language, onChange }: { value: number; max: number; language: Language; onChange: (n: number) => void }) {
  const t = textFor(language);
  const button = 'size-11 text-xl transition-colors hover:text-brand disabled:text-line';
  return (
    <div className="flex items-center rounded-xl border border-line">
      <button type="button" aria-label={t.less} disabled={value <= 1} onClick={() => onChange(value - 1)} className={button}>−</button>
      <span aria-live="polite" className="w-8 text-center font-semibold tabular-nums">{localDigits(value, language)}</span>
      <button type="button" aria-label={t.more} disabled={value >= max} onClick={() => onChange(value + 1)} className={button}>+</button>
    </div>
  );
}
