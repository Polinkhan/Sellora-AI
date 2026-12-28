import { themeVars, type Theme } from '@sellora/shared';
import { MessageCircle, Phone } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import type { Shop } from '@/lib/api';
import { textFor } from '@/lib/text';
import { CartLink } from './cart-link';
import { Pixel } from './pixel';
import { RememberRef } from './remember-ref';

const action = 'flex h-11 min-w-11 items-center justify-center gap-2 rounded-button px-2.5 text-[15px] text-ink transition-colors hover:bg-field';

/** Header, footer and look of every shop page. `theme` is set when a page has its own look. */
export function ShopFrame({ shop, theme, preview, children }: { shop: Shop; theme?: Theme | null; preview?: boolean; children: ReactNode }) {
  const t = textFor(shop.language);
  const look = theme ?? shop.theme;
  return (
    <div lang={shop.language} data-font={look.font} style={themeVars(look) as CSSProperties} className="flex min-h-screen flex-col bg-white text-ink">
      <header className="sticky top-0 z-20 bg-white/80 backdrop-blur-xl backdrop-saturate-150">
        <div className="mx-auto flex h-15 max-w-[1240px] items-center justify-between gap-6 px-4 sm:px-6">
          <a href="/" className="min-w-0 truncate text-xl font-semibold tracking-[-0.03em] sm:text-2xl">{shop.name}</a>
          {shop.categories.length > 1 && (
            <nav aria-label={t.categories} className="hidden min-w-0 flex-1 items-center gap-7 overflow-hidden text-[15px] text-slate lg:flex">
              {shop.categories.slice(0, 6).map((c) => <a key={c.slug} href={`/c/${c.slug}`} className="whitespace-nowrap transition-colors hover:text-ink">{c.name}</a>)}
            </nav>
          )}
          <div className="flex shrink-0 items-center gap-0.5">
            {shop.contactPhone && (
              <a href={`tel:${shop.contactPhone}`} className={action}>
                <Phone aria-hidden size={20} strokeWidth={1.7} />
                <span className="sr-only">{t.call} {shop.contactPhone}</span>
              </a>
            )}
            {shop.whatsappNumber && (
              <a href={`https://wa.me/88${shop.whatsappNumber}`} target="_blank" rel="noreferrer" className={action}><MessageCircle aria-hidden size={20} strokeWidth={1.7} /><span className="sr-only">WhatsApp</span></a>
            )}
            {shop.hasCart && <CartLink language={shop.language} />}
          </div>
        </div>
      </header>
      <main className="flex-1">{children}</main>
      <footer className="mt-10 bg-paper pb-28 pt-14 text-[15px] leading-6 text-muted md:pb-8">
        <div className="mx-auto flex max-w-[1240px] flex-wrap justify-between gap-x-16 gap-y-8 px-4 sm:px-6">
          <div className="max-w-sm">
            <p className="text-xl font-semibold tracking-[-0.03em] text-ink">{shop.name}</p>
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
          <div className="flex flex-col gap-2">
            <p className="font-semibold text-ink">{t.orders}</p>
            <a href="/track" className="hover:underline">{t.trackTitle}</a>
            {shop.returnPolicy && <a href="/policy" className="hover:underline">{t.returns}</a>}
          </div>
        </div>
        <p className="mx-auto mt-12 flex max-w-[1240px] flex-wrap gap-x-6 gap-y-1 px-4 text-sm sm:px-6"><span>{t.madeWith}</span><a href="/report" className="hover:underline">{t.report}</a></p>
      </footer>
      {!preview && <RememberRef subdomain={shop.subdomain} />}
      {shop.pixelId && !preview && <Pixel id={shop.pixelId} />}
    </div>
  );
}
