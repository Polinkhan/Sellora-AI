'use client';

import type { Language } from '@sellora/shared';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { localDigits, textFor } from '@/lib/text';

export function CartLink({ language }: { language: Language }) {
  const count = useCart().lines.reduce((n, l) => n + l.quantity, 0);
  return (
    <a href="/cart" className="relative flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-xl px-2.5 text-sm font-semibold transition-colors hover:bg-brand-tint hover:text-brand">
      <ShoppingBag aria-hidden size={19} strokeWidth={1.8} />
      <span className="max-sm:sr-only">{textFor(language).cart}</span>
      {count > 0 && (
        <span className="flex h-5 min-w-5 items-center justify-center rounded-full bg-brand px-1.5 text-xs tabular-nums text-white max-sm:absolute max-sm:right-0 max-sm:top-0.5">
          {localDigits(count, language)}
        </span>
      )}
    </a>
  );
}
