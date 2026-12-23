import type { ReactNode } from 'react';
import type { Shop } from '@/lib/api';
import { textFor } from '@/lib/text';

export function ShopFrame({ shop, children }: { shop: Shop; children: ReactNode }) {
  const t = textFor(shop.language);
  return (
    <div lang={shop.language} className="flex min-h-screen flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="/" className="truncate text-xl font-bold tracking-tight">{shop.name}</a>
          {shop.contactPhone && (
            <a href={`tel:${shop.contactPhone}`} className="shrink-0 text-sm font-semibold text-brand hover:underline">
              {t.call} {shop.contactPhone}
            </a>
          )}
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-10">{children}</main>
      <footer className="border-t border-line py-8 pb-28 text-center text-sm text-muted md:pb-8">
        <p className="font-semibold text-ink">{shop.name}</p>
        <p className="mt-1">{t.madeWith}</p>
      </footer>
    </div>
  );
}
