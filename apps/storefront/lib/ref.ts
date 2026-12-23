/**
 * Posts link to the shop with ?ref=<code>. The code is kept in this browser for a week, so an order
 * made later still counts for the post. Every shop has its own subdomain, so codes never mix.
 */
const KEY = 'sellora-ref';
const WEEK = 7 * 24 * 60 * 60_000;

export function rememberRef() {
  const code = new URLSearchParams(window.location.search).get('ref');
  if (!code || !/^[\w-]{1,20}$/.test(code)) return;
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, until: Date.now() + WEEK }));
  } catch {
    // Storage is blocked: the order just isn't linked to the post.
  }
}

export function savedRef(): string {
  try {
    const { code, until } = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { code?: string; until?: number };
    return code && until && until > Date.now() ? code : '';
  } catch {
    return '';
  }
}
