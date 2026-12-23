import { themeVars, type Theme } from '@sellora/shared';
import type { CSSProperties, ReactNode } from 'react';
import type { Shop } from '@/lib/api';
import { textFor } from '@/lib/text';
import { CartLink } from './cart-link';

/** Header, footer and look of every shop page. `theme` is set when a page has its own look. */
export function ShopFrame({ shop, theme, children }: { shop: Shop; theme?: Theme | null; children: ReactNode }) {
  const t = textFor(shop.language);
  const look = theme ?? shop.theme;
  return (
    <div lang={shop.language} data-font={look.font} style={themeVars(look) as CSSProperties} className="flex min-h-screen flex-col bg-white text-ink">
      <header className="border-b border-line">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
          <a href="/" className="truncate text-xl font-bold tracking-tight">{shop.name}</a>
          <div className="flex shrink-0 items-center gap-3">
            {shop.contactPhone && (
              <a href={`tel:${shop.contactPhone}`} className="flex h-11 items-center text-sm font-semibold text-brand hover:underline">
                {t.call}<span className={shop.hasCart ? 'ml-1 hidden sm:inline' : 'ml-1'}>{shop.contactPhone}</span>
              </a>
            )}
            {shop.hasCart && <CartLink language={shop.language} />}
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line py-8 pb-28 text-center text-sm text-muted md:pb-8">
        <p className="font-semibold text-ink">{shop.name}</p>
        <p className="mt-1">{t.madeWith}</p>
      </footer>
    </div>
  );
}
