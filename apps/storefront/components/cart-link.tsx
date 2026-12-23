'use client';

import type { Language } from '@sellora/shared';
import { useCart } from '@/lib/cart';
import { localDigits, textFor } from '@/lib/text';

export function CartLink({ language }: { language: Language }) {
  const count = useCart().lines.reduce((n, l) => n + l.quantity, 0);
  return (
    <a href="/cart" className="flex h-11 shrink-0 items-center gap-2 rounded-xl px-2 text-sm font-semibold hover:text-brand">
      <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M5 8h14l-1 12H6zM9 8V7a3 3 0 016 0v1" />
      </svg>
      {textFor(language).cart}
      {count > 0 && (
        <span className="flex h-6 min-w-6 items-center justify-center rounded-full bg-brand px-1.5 text-xs tabular-nums text-white">
          {localDigits(count, language)}
        </span>
      )}
    </a>
  );
}
