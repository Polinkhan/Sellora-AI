'use client';

import { MAX_QUANTITY } from '@sellora/shared';
import { useCallback, useSyncExternalStore } from 'react';

/**
 * The cart lives in the buyer's browser. Every shop has its own subdomain, so carts never mix.
 * It holds ids and quantities only; names and prices always come from the shop.
 */
export type CartLine = { productId: string; variantId: string | null; quantity: number };

const KEY = 'sellora-cart';
const CHANGED = 'sellora-cart-changed';
const NONE: CartLine[] = [];
let cached: { raw: string | null; lines: CartLine[] } = { raw: null, lines: NONE };

function read(): CartLine[] {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    // Storage is blocked in this browser; the cart stays empty.
  }
  if (raw === cached.raw) return cached.lines;
  let lines = NONE;
  try {
    const parsed: unknown = JSON.parse(raw ?? '[]');
    if (Array.isArray(parsed)) {
      lines = parsed.filter((l) => typeof l?.productId === 'string' && Number.isInteger(l.quantity) && l.quantity > 0);
    }
  } catch {
    // Not ours or damaged: start over.
  }
  cached = { raw, lines };
  return lines;
}

function write(lines: CartLine[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(lines));
  } catch {
    return;
  }
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}

const same = (a: CartLine, b: { productId: string; variantId: string | null }) =>
  a.productId === b.productId && a.variantId === b.variantId;

export function useCart() {
  const lines = useSyncExternalStore(subscribe, read, () => NONE);
  const add = useCallback((line: CartLine) => {
    const existing = read().find((l) => same(l, line));
    if (existing) {
      const quantity = Math.min(existing.quantity + line.quantity, MAX_QUANTITY);
      write(read().map((l) => (same(l, line) ? { ...l, quantity } : l)));
    } else write([...read(), line]);
  }, []);
  /** Quantity 0 removes the line. */
  const setQuantity = useCallback((line: CartLine, quantity: number) => {
    write(read().flatMap((l) => (!same(l, line) ? [l] : quantity > 0 ? [{ ...l, quantity }] : [])));
  }, []);
  return { lines, add, setQuantity, replace: write };
}
