'use client';

import type { Language } from '@sellora/shared';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '@/lib/cart';
import { localDigits, textFor } from '@/lib/text';

export function CartLink({ language }: { language: Language }) {
  const count = useCart().lines.reduce((n, l) => n + l.quantity, 0);
  return (
    <a href="/cart" className="relative flex h-11 min-w-11 shrink-0 items-center justify-center gap-2 rounded-button px-2.5 text-ink transition-colors hover:bg-field">
      <ShoppingBag aria-hidden size={20} strokeWidth={1.7} />
      <span className="sr-only">{textFor(language).cart}</span>
      {count > 0 && (
        <span className="absolute right-0.5 top-1 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-brand px-1 text-[11px] font-semibold tabular-nums text-white">
          {localDigits(count, language)}
        </span>
      )}
    </a>
  );
}
