import type { Language } from './schemas';

/** 8:30 pm in Dhaka. Bangla names the part of the day instead: রাত ৮:৩০. */
export function clockIn(iso: string, language: Language): string {
  const at = new Date(iso);
  const time = (locale: string, options: Intl.DateTimeFormatOptions) => at.toLocaleString(locale, { timeZone: 'Asia/Dhaka', ...options });
  if (language !== 'bn') return time('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true });
  const hour = Number(time('en-GB', { hour: '2-digit', hourCycle: 'h23' }));
  const part = hour < 4 ? 'রাত' : hour < 6 ? 'ভোর' : hour < 12 ? 'সকাল' : hour < 15 ? 'দুপুর' : hour < 18 ? 'বিকেল' : hour < 20 ? 'সন্ধ্যা' : 'রাত';
  return `${part} ${time('bn-BD', { hour: 'numeric', minute: '2-digit', hour12: true }).replace(/\s*[AP]M$/i, '')}`;
}
