import type { Language } from '@sellora/shared';
import { localDigits, textFor } from '@/lib/text';

export function Quantity({ value, max, language, onChange }: { value: number; max: number; language: Language; onChange: (n: number) => void }) {
  const t = textFor(language);
  const button = 'grid size-9 place-items-center rounded-button text-xl leading-none transition-colors hover:bg-white disabled:opacity-30';
  return (
    <div className="flex items-center rounded-button bg-field p-1">
      <button type="button" aria-label={t.less} disabled={value <= 1} onClick={() => onChange(value - 1)} className={button}>−</button>
      <span aria-live="polite" className="w-9 text-center text-[17px] font-medium tabular-nums">{localDigits(value, language)}</span>
      <button type="button" aria-label={t.more} disabled={value >= max} onClick={() => onChange(value + 1)} className={button}>+</button>
    </div>
  );
}
