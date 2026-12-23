import { toAsciiDigits } from './phone';
import type { Language } from './schemas';

/** "1,250" or "১২৫০" → 125000 paisa. Null when it isn't a plain amount. */
export function takaToPaisa(input: string): number | null {
  const s = toAsciiDigits(input).replace(/[,\s৳]/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(Number(s) * 100);
}

/** 125000 → "1250", for filling in a form field. */
export function paisaToTaka(paisa: number | null | undefined): string {
  if (paisa == null) return '';
  return paisa % 100 ? (paisa / 100).toFixed(2) : String(paisa / 100);
}

/** 125000 → "৳1,250" or "৳১,২৫০". Shows paisa only when there are any. */
export function formatTaka(paisa: number, language: Language = 'en'): string {
  const digits = paisa % 100 ? 2 : 0;
  const n = new Intl.NumberFormat(language === 'bn' ? 'bn-BD' : 'en-IN', {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  }).format(paisa / 100);
  return `৳${n}`;
}
