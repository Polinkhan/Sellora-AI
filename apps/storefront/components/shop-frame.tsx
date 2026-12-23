import { themeVars, type Theme } from '@sellora/shared';
import type { CSSProperties, ReactNode } from 'react';
import type { Shop } from '@/lib/api';
import { textFor } from '@/lib/text';
import { CartLink } from './cart-link';
import { Pixel } from './pixel';
import { RememberRef } from './remember-ref';

/** Header, footer and look of every shop page. `theme` is set when a page has its own look. */
export function ShopFrame({ shop, theme, preview, children }: { shop: Shop; theme?: Theme | null; preview?: boolean; children: ReactNode }) {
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
                {t.call}<span className={shop.hasCart || shop.whatsappNumber ? 'ml-1 hidden sm:inline' : 'ml-1'}>{shop.contactPhone}</span>
              </a>
            )}
            {shop.whatsappNumber && (
              <a href={`https://wa.me/88${shop.whatsappNumber}`} target="_blank" rel="noreferrer" className="flex h-11 items-center text-sm font-semibold text-brand hover:underline">WhatsApp</a>
            )}
            {shop.hasCart && <CartLink language={shop.language} />}
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="border-t border-line pb-28 pt-10 text-sm text-slate md:pb-10">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-x-12 gap-y-6 px-4 sm:px-6">
          <div className="max-w-sm">
            <p className="text-base font-semibold text-ink">{shop.name}</p>
            {shop.about && <p className="mt-2 whitespace-pre-line leading-relaxed">{shop.about}</p>}
          </div>
          {(shop.contactPhone || shop.whatsappNumber || shop.address || shop.facebookUrl) && (
            <div>
              <p className="font-semibold text-ink">{t.contact}</p>
              {shop.contactPhone && <a href={`tel:${shop.contactPhone}`} className="mt-2 block hover:underline">{shop.contactPhone}</a>}
              {shop.whatsappNumber && <a href={`https://wa.me/88${shop.whatsappNumber}`} target="_blank" rel="noreferrer" className="mt-2 block hover:underline">WhatsApp: {shop.whatsappNumber}</a>}
              {shop.address && <p className="mt-2 max-w-xs">{shop.address}</p>}
              {shop.facebookUrl && <a href={shop.facebookUrl} rel="noreferrer" className="mt-2 block hover:underline">Facebook</a>}
            </div>
          )}
          {shop.returnPolicy && <a href="/policy" className="font-semibold text-ink hover:underline">{t.returns}</a>}
        </div>
        <p className="mx-auto mt-8 max-w-6xl px-4 text-muted sm:px-6">{t.madeWith}<a href="/report" className="ml-4 hover:underline">{t.report}</a></p>
      </footer>
      {!preview && <RememberRef subdomain={shop.subdomain} />}
      {shop.pixelId && !preview && <Pixel id={shop.pixelId} />}
    </div>
  );
}
