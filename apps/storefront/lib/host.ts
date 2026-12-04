/**
 * Works out which shop a request is for from its Host header.
 * "rupkotha.sellora.ai" → "rupkotha"; "sellora.ai" or "www.sellora.ai" → null.
 * Locally the root domain is "localhost:3001", so shops live at "<name>.localhost:3001".
 */
export function shopFromHost(host: string | null, rootDomain: string): string | null {
  if (!host) return null;
  const h = host.toLowerCase();
  const root = rootDomain.toLowerCase();
  if (h === root || !h.endsWith('.' + root)) return null;
  const sub = h.slice(0, -(root.length + 1));
  if (!sub || sub.includes('.') || sub === 'www') return null;
  return sub;
}
