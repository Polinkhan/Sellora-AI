import type { Product, Shop } from '@/lib/api';
import { fill, localDigits, textFor } from '@/lib/text';
import { Stars } from '@sellora/ui';

/** 5 is written 5.0, like the averages beside it. */
const one = (n: number, lang: Shop['language']) => n.toLocaleString(lang === 'bn' ? 'bn-BD' : 'en', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/** "4.8 from 12 reviews", linking to them. Nothing before the first one. */
export function Rating({ product, shop, link }: { product: Product; shop: Shop; link?: boolean }) {
  if (!product.rating) return null;
  const t = textFor(shop.language);
  const { average, count } = product.rating;
  const body = (
    <>
      <Stars value={average} />
      <span aria-label={fill(t.ratingLabel, { stars: one(average, shop.language) })}>{one(average, shop.language)}</span>
      <span className="text-muted">{link ? fill(count === 1 ? t.reviewCountOne : t.reviewCount, { n: localDigits(count, shop.language) }) : `(${localDigits(count, shop.language)})`}</span>
    </>
  );
  const style = 'flex items-center gap-1.5 text-[15px] tabular-nums';
  return link ? <a href="#reviews" className={`${style} group w-fit [&>:last-child]:hover:underline`}>{body}</a> : <span className={style}>{body}</span>;
}

/** What buyers who received the product wrote about it. */
export function BuyerReviews({ product, shop }: { product: Product; shop: Shop }) {
  if (!product.rating || !product.reviews?.length) return null;
  const lang = shop.language;
  const t = textFor(lang);
  const { average, count } = product.rating;
  return (
    <section id="reviews" className="mx-auto max-w-[1240px] scroll-mt-16 px-4 py-14 sm:px-6 sm:py-24">
      <div className="grid gap-10 md:grid-cols-[1fr_2fr] md:gap-16">
        <div className="md:sticky md:top-24 md:self-start">
          <h2 className="text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[2.75rem]">{t.reviews}</h2>
          <p className="mt-6 text-[4.5rem] font-semibold leading-none tracking-[-0.05em] tabular-nums">{one(average, lang)}</p>
          <div className="mt-4"><Stars value={average} size={22} /></div>
          <p className="mt-3 text-[15px] leading-6 text-muted">{fill(count === 1 ? t.reviewsFromOne : t.reviewsFrom, { n: localDigits(count, lang) })}</p>
        </div>
        <ul className="divide-y divide-line">
          {product.reviews.map((r) => (
            <li key={r.id} className="py-7 first:pt-0 last:pb-0">
              <div className="flex items-center justify-between gap-4">
                <span className="flex items-center gap-2.5"><Stars value={r.rating} size={18} /><span className="sr-only">{fill(t.ratingLabel, { stars: localDigits(r.rating, lang) })}</span></span>
                <span className="text-sm text-muted">{new Date(r.createdAt).toLocaleDateString(lang === 'bn' ? 'bn-BD' : 'en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Dhaka' })}</span>
              </div>
              {r.text && <p className="mt-3 whitespace-pre-line text-[19px] leading-[1.5] tracking-[-0.012em]">{r.text}</p>}
              <p className="mt-2 text-[15px] text-muted">{r.name}</p>
              {r.reply && (
                <div className="mt-4 rounded-2xl bg-paper px-5 py-4 text-[15px] leading-6">
                  <p className="font-medium">{fill(t.shopReplied, { shop: shop.name })}</p>
                  <p className="mt-0.5 whitespace-pre-line text-slate">{r.reply}</p>
                </div>
              )}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
