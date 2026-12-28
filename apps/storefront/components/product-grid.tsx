import { formatTaka } from '@sellora/shared';
import type { Product, Shop } from '@/lib/api';
import { textFor } from '@/lib/text';
import { Rating } from './buyer-reviews';

/* eslint-disable @next/next/no-img-element -- images are already resized by the API */

export function Price({ shop, product, large }: { shop: Shop; product: Product; large?: boolean }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
      <span className={large ? 'text-[1.75rem] font-semibold tracking-[-0.03em]' : 'text-[17px]'}>{formatTaka(product.price, shop.language)}</span>
      {product.comparePrice && <s className={`text-muted ${large ? 'text-lg' : ''}`}>{formatTaka(product.comparePrice, shop.language)}</s>}
    </span>
  );
}

/** Links to the shop's categories. `current` is the open one; without it, "All" is. */
export function CategoryNav({ shop, current }: { shop: Shop; current?: string }) {
  const t = textFor(shop.language);
  if (!shop.categories.length) return null;
  const links = [{ href: '/', name: t.all, on: !current }, ...shop.categories.map((c) => ({ href: `/c/${c.slug}`, name: c.name, on: c.slug === current }))];
  return (
    <nav aria-label={t.categories} className="-mx-4 mb-8 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0">
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          aria-current={l.on ? 'page' : undefined}
          className={`flex h-11 shrink-0 items-center rounded-button px-5 text-[15px] font-medium transition-colors ${l.on ? 'bg-ink text-white' : 'bg-field text-ink hover:bg-field-strong'}`}
        >
          {l.name}
        </a>
      ))}
    </nav>
  );
}

/** Previous and next. `path` keeps the search words or the category. */
export function Pager({ shop, path, page, pages }: { shop: Shop; path: string; page: number; pages: number }) {
  const t = textFor(shop.language);
  if (pages < 2) return null;
  const to = (n: number) => `${path}${path.includes('?') ? '&' : '?'}page=${n}`;
  const style = 'inline-flex h-12 items-center rounded-button bg-field px-6 font-medium transition-colors hover:bg-field-strong';
  const number = (n: number) => n.toLocaleString(shop.language === 'bn' ? 'bn-BD' : 'en-IN');
  return (
    <nav aria-label={t.pages} className="mt-10 flex items-center justify-center gap-4">
      {page > 1 && <a href={to(page - 1)} rel="prev" className={style}>{t.previous}</a>}
      <span className="tabular-nums text-slate">{number(page)} / {number(pages)}</span>
      {page < pages && <a href={to(page + 1)} rel="next" className={style}>{t.next}</a>}
    </nav>
  );
}

export function ProductGrid({ shop, products, large }: { shop: Shop; products: Product[]; large?: boolean }) {
  const t = textFor(shop.language);
  const columns = products.length === 1 ? 'max-w-md' : large && products.length !== 4 ? 'grid-cols-2 lg:grid-cols-3' : large ? 'grid-cols-2 lg:grid-cols-4' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
  return (
    <ul className={`grid gap-x-3.5 gap-y-9 sm:gap-x-6 sm:gap-y-14 ${columns}`}>
      {products.map((p) => (
        <li key={p.id}>
          <a href={`/p/${p.slug}`} className="group block">
            <span className={`relative flex items-center justify-center overflow-hidden rounded-2xl bg-paper text-6xl font-semibold text-ink/10 ${large ? 'aspect-[4/5]' : 'aspect-square'}`}>
              {p.images[0] ? (
                <img src={large ? p.images[0].url : p.images[0].thumbUrl} alt="" loading="lazy" className="size-full object-cover transition-transform duration-700 ease-out group-hover:scale-[1.04]" />
              ) : (
                p.name[0]
              )}
              {p.images[1] && <img src={large ? p.images[1].url : p.images[1].thumbUrl} alt="" loading="lazy" className="absolute inset-0 hidden size-full object-cover opacity-0 transition-opacity duration-500 [@media(hover:hover)]:block group-hover:opacity-100" />}
              {p.maxQuantity < 1 && <span className="absolute left-3 top-3 rounded-button bg-white/85 px-3 py-1.5 text-sm font-medium text-ink backdrop-blur">{t.soldOut}</span>}
            </span>
            <span className={`mt-4 line-clamp-2 block text-[17px] font-medium leading-[1.3] tracking-[-0.015em] ${large ? 'sm:text-[19px]' : ''}`}>{p.name}</span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <Price shop={shop} product={p} />
            </span>
            {p.rating && <span className="mt-1.5 block"><Rating shop={shop} product={p} /></span>}
          </a>
        </li>
      ))}
    </ul>
  );
}
