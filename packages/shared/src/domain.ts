import { z } from 'zod';

/** Endings that people buy names under, besides plain ones like .com. */
const TWO_PART_ENDINGS = /\.(com|net|org|edu|info|co|ac|gov)\.[a-z]{2}$/;

/**
 * Turns what a seller types into the host buyers will use: "https://Rupkotha.com/" → "www.rupkotha.com".
 * A bare name gets www, because most DNS companies can't point a bare name at another name.
 */
export function shopHost(typed: string): string | null {
  const host = typed.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '').replace(/\.$/, '');
  if (host.length > 200 || !/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z][a-z0-9-]{1,62}$/.test(host)) return null;
  return isBare(host) ? `www.${host}` : host;
}

const isBare = (host: string) => host.split('.').length === (TWO_PART_ENDINGS.test(host) ? 3 : 2);

/** The name bought at the domain company: "www.rupkotha.com.bd" → "rupkotha.com.bd". */
export function boughtName(host: string): string {
  const parts = host.split('.');
  return parts.slice(TWO_PART_ENDINGS.test(host) ? -3 : -2).join('.');
}

export const domainSchema = z.object({
  host: z.string().transform((v, ctx) => {
    const host = shopHost(v);
    if (!host) ctx.addIssue({ code: z.ZodIssueCode.custom, message: 'Write the domain like rupkotha.com' });
    return host ?? z.NEVER;
  }),
});
export type DomainInput = z.infer<typeof domainSchema>;
