/** Names that can never be a shop subdomain: they belong to the platform. */
export const RESERVED_SUBDOMAINS: ReadonlySet<string> = new Set([
  'admin', 'api', 'app', 'assets', 'billing', 'blog', 'cdn', 'console', 'dashboard', 'dev',
  'docs', 'email', 'files', 'help', 'login', 'mail', 'media', 'origin', 'pay', 'secure', 'sellora', 'shop', 'shops', 'static', 'staging',
  'status', 'store', 'support', 'test', 'www',
]);

export const SUBDOMAIN_MIN = 3;
export const SUBDOMAIN_MAX = 30;

const VALID = /^[a-z0-9](?:[a-z0-9-]*[a-z0-9])?$/;

export type SubdomainProblem = 'too_short' | 'too_long' | 'invalid_characters' | 'reserved';

/** Turns a shop name into a subdomain suggestion: "Rupkotha Fashion!" → "rupkotha-fashion". */
export function suggestSubdomain(shopName: string): string {
  return shopName
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SUBDOMAIN_MAX)
    .replace(/-+$/g, '');
}

export function checkSubdomain(value: string): SubdomainProblem | null {
  if (value.length < SUBDOMAIN_MIN) return 'too_short';
  if (value.length > SUBDOMAIN_MAX) return 'too_long';
  if (!VALID.test(value) || value.includes('--')) return 'invalid_characters';
  if (RESERVED_SUBDOMAINS.has(value)) return 'reserved';
  return null;
}
