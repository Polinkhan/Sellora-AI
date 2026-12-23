import { visitSource } from '@sellora/shared';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';
const KEY = 'sellora-day';
type Today = { day: string; source: string; refs: string[] };

/** What this browser did in this shop today. It stays here: the server only gets "first visit today" or not. */
function today(): Today | null {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null') as Today | null;
    return saved?.day === dhakaDay() ? saved : null;
  } catch {
    return null;
  }
}
const dhakaDay = () => new Date(Date.now() + 6 * 60 * 60_000).toISOString().slice(0, 10);
const slug = () => /^\/p\/([^/]+)/.exec(window.location.pathname)?.[1] ?? null;

function send(subdomain: string, body: object) {
  // A lost count is not the buyer's problem, so errors are ignored.
  fetch(`${API}/v1/public/shops/${encodeURIComponent(subdomain)}/visits`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true,
  }).catch(() => {});
}

export function countView(subdomain: string) {
  const known = today();
  const ref = new URLSearchParams(window.location.search).get('ref') ?? '';
  const newRef = /^[\w-]{1,20}$/.test(ref) && !known?.refs.includes(ref) ? ref : '';
  const source = visitSource(window.location.href, document.referrer);
  // Moving around inside the shop keeps the source the buyer came from.
  const state: Today = { day: dhakaDay(), source: source === 'direct' && known ? known.source : source, refs: [...(known?.refs ?? []), ...(newRef ? [newRef] : [])].slice(-50) };
  let first = !known;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    // Storage is blocked: count the page, not a new visitor on every page.
    first = false;
  }
  send(subdomain, { slug: slug(), source: state.source, ref: newRef, first });
}

export function countStart(subdomain: string) {
  send(subdomain, { slug: slug(), source: today()?.source ?? 'direct', start: true });
}
