/** "০১৭" → "017". Buyers on Bangla keyboards type Bangla digits. */
export function toAsciiDigits(input: string): string {
  return input.replace(/[০-৯]/g, (d) => String(d.charCodeAt(0) - 0x09e6));
}

/**
 * Bangladeshi mobile numbers: 11 digits, starting 013–019.
 * Accepts the common ways people type them (+880…, 880…, spaces, dashes, Bangla digits)
 * and returns the canonical local form, e.g. "01712345678".
 */
const BD_MOBILE = /^01[3-9]\d{8}$/;

export function normalizeBdPhone(input: string): string | null {
  let digits = toAsciiDigits(input).replace(/[\s\-().]/g, '');
  if (digits.startsWith('+')) digits = digits.slice(1);
  if (digits.startsWith('880')) digits = '0' + digits.slice(3);
  return BD_MOBILE.test(digits) ? digits : null;
}

/** "01712345678" → "01XXXXXX678", for logs and screens that should not show the full number. */
export function maskPhone(phone: string): string {
  if (phone.length < 5) return phone;
  return phone.slice(0, 2) + 'X'.repeat(phone.length - 5) + phone.slice(-3);
}
