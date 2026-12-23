import { normalizeBdPhone } from '@sellora/shared';
import { useEffect, useRef, type RefObject } from 'react';
import type { Shop } from './api';
import type { CartLine } from './cart';

const API = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000';

/**
 * Saves the phone and name once the buyer stops typing, so the seller can call if they leave.
 * The form tells the buyer this. Does nothing in the editor's preview, or while `paused`.
 */
export function useSaveIncomplete(
  shop: Shop,
  { phone, name, items }: { phone: string; name: string; items: CartLine[] },
  form: RefObject<HTMLElement | null>,
  paused: boolean,
) {
  const saved = useRef('');
  const valid = normalizeBdPhone(phone);
  const body = valid && items.length ? JSON.stringify({ phone: valid, name: name.trim(), items }) : '';

  useEffect(() => {
    if (!shop.savesIncomplete || paused || !body || body === saved.current) return;
    const timer = setTimeout(() => {
      if (form.current?.closest('[data-preview]')) return;
      saved.current = body;
      // A lost save is not the buyer's problem, so errors are ignored.
      fetch(`${API}/v1/public/shops/${encodeURIComponent(shop.subdomain)}/incomplete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body,
        keepalive: true,
      }).catch(() => {});
    }, 1200);
    return () => clearTimeout(timer);
  }, [shop, body, form, paused]);
}
