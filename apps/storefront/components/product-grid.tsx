import { formatTaka } from '@sellora/shared';
import type { Product, Shop } from '@/lib/api';
import { textFor } from '@/lib/text';

/* eslint-disable @next/next/no-img-element -- images are already resized by the API */

export function Price({ shop, product, large }: { shop: Shop; product: Product; large?: boolean }) {
  return (
    <span className="flex flex-wrap items-baseline gap-x-2 tabular-nums">
      <span className={`font-bold text-brand ${large ? 'text-2xl' : ''}`}>{formatTaka(product.price, shop.language)}</span>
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
    <nav aria-label={t.categories} className="-mx-4 mb-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:px-0">
      {links.map((l) => (
        <a
          key={l.href}
          href={l.href}
          aria-current={l.on ? 'page' : undefined}
          className={`flex h-11 shrink-0 items-center rounded-xl border px-4 text-sm font-semibold ${l.on ? 'border-brand bg-brand text-white' : 'border-line hover:border-brand hover:text-brand'}`}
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
  const style = 'inline-flex h-12 items-center rounded-xl border border-line px-5 font-bold hover:border-brand hover:text-brand';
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
  const columns = products.length === 1 ? 'max-w-md' : large ? 'sm:grid-cols-2' : 'grid-cols-2 md:grid-cols-3 lg:grid-cols-4';
  return (
    <ul className={`grid gap-x-4 gap-y-8 sm:gap-x-6 ${columns}`}>
      {products.map((p) => (
        <li key={p.id}>
          <a href={`/p/${p.slug}`} className="group block">
            <span className={`flex items-center justify-center overflow-hidden rounded-2xl bg-paper text-5xl font-bold text-line ${large ? 'aspect-[4/5]' : 'aspect-square'}`}>
              {p.images[0] ? (
                <img src={large ? p.images[0].url : p.images[0].thumbUrl} alt="" loading="lazy" className="size-full object-cover" />
              ) : (
                p.name[0]
              )}
            </span>
            <span className={`mt-3 line-clamp-2 block font-semibold group-hover:underline ${large ? 'text-lg' : ''}`}>{p.name}</span>
            <span className="mt-1 flex flex-wrap items-baseline gap-x-2">
              <Price shop={shop} product={p} />
              {p.maxQuantity < 1 && <span className="text-sm font-medium text-danger">{t.soldOut}</span>}
            </span>
          </a>
        </li>
      ))}
    </ul>
  );
}
