import { formatTaka, isSectionEmpty, youtubeId, type PageSpec, type Section, type SectionOf } from '@sellora/shared';
import { Banknote, Truck } from 'lucide-react';
import type { ReactNode } from 'react';
import type { Image, Images, Product, Shop } from '@/lib/api';
import { fill, localDigits, textFor } from '@/lib/text';
import { BuyerReviews, Rating } from './buyer-reviews';
import { Countdown } from './countdown';
import { Gallery } from './gallery';
import { OrderBar } from './order-bar';
import { OrderForm } from './order-form';
import { CategoryNav, Price, ProductGrid } from './product-grid';

/** What sections can draw on. `product` is set on product pages only. */
export type PageData = { shop: Shop; products: Product[]; /** How many the shop has. `products` holds the first page. */ total: number; product: Product | null; images: Images };

type PartProps<T extends Section['type']> = { section: SectionOf<T>; data: PageData; main: boolean };

/** Draws a page from its spec. Used for the live shop and for the editor's preview. */
export function Sections({ spec, data }: { spec: PageSpec; data: PageData }) {
  const { shop, product } = data;
  const shown = spec.sections.filter((s) => !s.hidden && !isSectionEmpty(s, product?.images.length ?? 0));
  // Exactly one h1 per page: the first section that names the shop or product.
  const main = shown.find((s) => s.type === 'hero' || s.type === 'buy')?.id;
  return (
    <>
      {!main && <h1 className="sr-only">{product?.name ?? shop.name}</h1>}
      {shown.map((s) => (
        <div key={s.id} data-section={s.id}>{draw(s, data, s.id === main)}</div>
      ))}
      {product && <BuyerReviews shop={shop} product={product} />}
      {product && product.maxQuantity > 0 && <OrderBar label={textFor(shop.language).orderNow} />}
    </>
  );
}

function draw(s: Section, data: PageData, main: boolean): ReactNode {
  const lang = data.shop.language;
  switch (s.type) {
    case 'hero':
      return <Hero section={s} data={data} main={main} />;
    case 'products':
      return <Products section={s} data={data} main={main} />;
    case 'buy':
      return data.product && <Buy shop={data.shop} product={data.product} main={main} />;
    case 'order':
      return data.product && <Order section={s} data={data} main={main} />;
    case 'benefits':
      return <Benefits section={s} data={data} main={main} />;
    case 'text':
      return <TextBlock section={s} data={data} main={main} />;
    case 'gallery':
      return <Photos section={s} data={data} main={main} />;
    case 'video':
      return (
        <Wrap heading={s.props.heading}>
          <iframe
            src={`https://www.youtube-nocookie.com/embed/${youtubeId(s.props.url)}`}
            title={s.props.heading || 'YouTube'}
            loading="lazy"
            allow="encrypted-media; picture-in-picture; fullscreen"
            className="aspect-video w-full rounded-2xl bg-paper"
          />
        </Wrap>
      );
    case 'reviews':
      return (
        <Wrap heading={s.props.heading}>
          <ul className="grid gap-4 md:grid-cols-3">
            {s.props.items.filter((i) => i.text).map((i, n) => (
              <li key={n}>
                <figure className="flex h-full flex-col justify-between gap-8 rounded-2xl bg-paper p-7">
                  <blockquote className="text-[19px] leading-[1.5] tracking-[-0.012em]">{i.text}</blockquote>
                  {i.name && <figcaption className="text-[15px] text-muted">{i.name}</figcaption>}
                </figure>
              </li>
            ))}
          </ul>
        </Wrap>
      );
    case 'faq':
      return (
        <Wrap heading={s.props.heading} narrow>
          <div className="divide-y divide-line">
            {s.props.items.filter((i) => i.question && i.answer).map((i, n) => (
              <details key={n} className="group">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-6 text-[19px] font-medium tracking-[-0.018em] [&::-webkit-details-marker]:hidden">
                  {i.question}
                  <span aria-hidden className="text-2xl font-light leading-none text-muted transition-transform duration-300 group-open:rotate-45">+</span>
                </summary>
                <p className="whitespace-pre-line pb-7 pr-8 text-[17px] leading-[1.6] text-muted">{i.answer}</p>
              </details>
            ))}
          </div>
        </Wrap>
      );
    case 'promise': {
      const card = s.variant === 'card';
      const body = (
        <>
          {s.props.heading && <h2 className="text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[2.75rem]">{s.props.heading}</h2>}
          {s.props.text && <p className={`mx-auto mt-4 max-w-2xl text-lg whitespace-pre-line leading-relaxed ${card ? 'text-slate' : 'text-white/90'}`}>{s.props.text}</p>}
        </>
      );
      return card ? (
        <Wrap narrow><div className="rounded-2xl bg-brand-tint p-10 text-center sm:p-14">{body}</div></Wrap>
      ) : (
        <section className="bg-brand px-4 py-20 text-center text-white sm:py-28">{body}</section>
      );
    }
    case 'comparison':
      return (
        <Wrap heading={s.props.heading} narrow>
          <table className="w-full text-left">
            <thead>
              <tr className="border-b border-line">
                <td />
                <th scope="col" className="w-[34%] rounded-t-xl bg-brand-tint px-4 py-3 font-semibold text-brand">{s.props.ours || data.shop.name}</th>
                <th scope="col" className="w-[30%] px-4 py-3 font-semibold text-slate">{s.props.others || textFor(lang).others}</th>
              </tr>
            </thead>
            <tbody>
              {s.props.items.filter((i) => i.title).map((i, n) => (
                <tr key={n} className="border-b border-line">
                  <th scope="row" className="py-4 pr-3 font-semibold">{i.title}</th>
                  <td className="bg-brand-tint px-4 py-4 font-semibold">{i.ours}</td>
                  <td className="px-4 py-4 text-slate">{i.others}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Wrap>
      );
    case 'countdown':
      return s.props.endsAt && <Countdown endsAt={s.props.endsAt} heading={s.props.heading} language={lang} />;
  }
}

function Wrap({ heading, narrow, id, children }: { heading?: string; narrow?: boolean; id?: string; children: ReactNode }) {
  return (
    <section id={id} className={`mx-auto scroll-mt-16 px-4 py-14 sm:px-6 sm:py-24 ${narrow ? 'max-w-3xl' : 'max-w-[1240px]'}`}>
      {heading && <h2 className="mb-8 text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[2.75rem]">{heading}</h2>}
      {children}
    </section>
  );
}

/* eslint-disable @next/next/no-img-element -- images are already resized by the API */

function Photo({ image, alt = '', className, eager }: { image: Image; alt?: string; className: string; eager?: boolean }) {
  return (
    <img
      src={image.url}
      width={image.width}
      height={image.height}
      alt={alt}
      loading={eager ? undefined : 'lazy'}
      fetchPriority={eager ? 'high' : undefined}
      className={className}
    />
  );
}

function Hero({ section: { variant, props }, data, main }: PartProps<'hero'>) {
  const { shop, product, products, images } = data;
  const image = (props.imageId && images[props.imageId]) || (product ? product.images[0] : products.find((p) => p.images[0])?.images[0]);
  const heading = props.heading || (product ? product.name : shop.name);
  const Heading = main ? 'h1' : 'h2';
  const href = product ? '#order' : '#products';

  if (variant === 'cover') {
    return (
      <section className="relative flex min-h-[min(82svh,860px)] items-end overflow-hidden bg-ink text-white">
        {image && <Photo image={image} eager className="absolute inset-0 size-full object-cover" />}
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/25 to-transparent" />
        <div className="relative mx-auto w-full max-w-[1240px] px-4 pb-12 pt-32 sm:px-6 sm:pb-20">
          <Heading className="max-w-3xl text-balance text-[2.9rem] font-semibold leading-[1.02] tracking-[-0.045em] sm:text-[5.5rem] sm:leading-[0.98] lang-bn:leading-[1.2]">{heading}</Heading>
          {props.text && <p className="mt-4 max-w-xl whitespace-pre-line text-[19px] leading-[1.45] text-white/85">{props.text}</p>}
          {product && <p className="mt-4 text-2xl font-semibold tabular-nums">{formatTaka(product.price, shop.language)}</p>}
          {props.button && <a href={href} className="mt-8 inline-flex h-13 items-center rounded-button bg-white px-7 text-[17px] font-medium transition-colors text-ink hover:bg-white/90">{props.button}</a>}
        </div>
      </section>
    );
  }

  const center = variant === 'center';
  const words = (
    <div className={center ? 'mx-auto flex max-w-2xl flex-col items-center text-center' : 'flex flex-col items-start'}>
      <Heading className="text-balance text-[2.9rem] font-semibold leading-[1.04] tracking-[-0.045em] sm:text-[4.5rem] sm:leading-[1] lang-bn:leading-[1.22]">{heading}</Heading>
      {props.text && <p className="mt-5 whitespace-pre-line text-[19px] leading-[1.5] tracking-[-0.012em] text-muted">{props.text}</p>}
      {product && <div className={`mt-5 flex flex-col gap-3 ${center ? 'items-center' : ''}`}><Price shop={shop} product={product} large /><Rating shop={shop} product={product} link /></div>}
      {props.button && <a href={href} className="mt-7 inline-flex h-13 items-center rounded-button bg-brand px-7 text-[17px] font-medium transition-colors text-white hover:bg-brand-dark">{props.button}</a>}
    </div>
  );
  if (center) {
    return (
      <section className="mx-auto max-w-[1240px] px-4 py-12 sm:px-6 sm:py-20">
        {words}
        {image && <Photo image={image} eager className="mt-12 aspect-[4/3] w-full rounded-2xl bg-paper object-cover sm:aspect-[21/9]" />}
      </section>
    );
  }
  return (
    <section className="mx-auto grid max-w-[1240px] items-center gap-8 px-4 pb-10 pt-4 sm:px-6 sm:py-16 md:grid-cols-2 md:gap-16">
      {image && <Photo image={image} eager className="aspect-[4/5] w-full rounded-2xl bg-paper object-cover md:order-last" />}
      {words}
    </section>
  );
}

function Products({ section: { variant, props }, data }: PartProps<'products'>) {
  const { shop, products, total } = data;
  const t = textFor(shop.language);
  if (!products.length) {
    return (
      <Wrap id="products">
        <p className="text-2xl font-semibold">{t.openingSoon}</p>
        <p className="mt-2 text-slate">{t.openingText}</p>
      </Wrap>
    );
  }
  return (
    <Wrap id="products" heading={props.heading}>
      {products.length > 1 && <CategoryNav shop={shop} />}
      <ProductGrid shop={shop} products={products} large={variant === 'large'} />
      {total > products.length && (
        <p className="mt-10 text-center">
          <a href="/all" className="inline-flex h-13 items-center rounded-button bg-field px-7 font-semibold text-ink transition-colors hover:bg-field-strong">{t.seeAll}</a>
        </p>
      )}
    </Wrap>
  );
}

/** What it costs to get it, before the buyer reaches the form. */
function Terms({ shop }: { shop: Shop }) {
  const t = textFor(shop.language);
  const { deliveryInside, deliveryOutside, freeDeliveryMin } = shop.delivery;
  const price = (n: number) => (n ? formatTaka(n, shop.language) : t.free);
  const row = 'flex items-start gap-2.5';
  return (
    <ul className="mt-6 flex flex-col gap-3 text-[15px] leading-6 text-muted">
      <li className={row}><Banknote aria-hidden size={20} strokeWidth={1.7} className="mt-0.5 shrink-0 text-brand" /><span><span className="text-ink">{t.cod}</span><span className="block">{t.codText}</span></span></li>
      <li className={row}>
        <Truck aria-hidden size={20} strokeWidth={1.7} className="mt-0.5 shrink-0 text-brand" />
        <span>
          <span className="text-ink">{deliveryInside === deliveryOutside ? fill(t.deliveryPrice, { price: price(deliveryInside) }) : fill(t.deliveryPrices, { inside: price(deliveryInside), outside: price(deliveryOutside) })}</span>
          {!!freeDeliveryMin && <span className="block">{fill(t.freeFrom, { price: price(freeDeliveryMin) })}</span>}
        </span>
      </li>
    </ul>
  );
}

function Buy({ shop, product, main }: { shop: Shop; product: Product; main: boolean }) {
  const t = textFor(shop.language);
  const Heading = main ? 'h1' : 'h2';
  return (
    <section className="mx-auto grid max-w-[1240px] gap-8 px-4 pb-14 sm:px-6 sm:py-10 md:grid-cols-[1.12fr_1fr] md:gap-16">
      <div className="md:sticky md:top-20 md:self-start">
        <Gallery images={product.images} name={product.name} photoLabel={t.photo} />
      </div>
      <div className="flex flex-col gap-6">
        <div>
          <Heading className="text-3xl font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[2.75rem]">{product.name}</Heading>
          <div className="mt-3 flex flex-wrap items-baseline gap-x-3">
            <Price shop={shop} product={product} large />
          </div>
          <div className="mt-3 empty:hidden"><Rating shop={shop} product={product} link /></div>
          <Terms shop={shop} />
        </div>
        {product.description && <p className="whitespace-pre-line text-[17px] leading-[1.6] text-muted">{product.description}</p>}
        <OrderForm key={product.id} shop={shop} product={product} />
      </div>
    </section>
  );
}

function Order({ section: { props }, data }: PartProps<'order'>) {
  const { shop } = data;
  const product = data.product!;
  return (
    <section className="bg-paper px-4 py-14 sm:py-24">
      <div className="mx-auto max-w-xl">
        <div className="mb-5 flex items-center gap-4">
          {product.images[0] && <img src={product.images[0].thumbUrl} alt="" className="size-20 rounded-xl object-cover" />}
          <div>
            <p className="text-lg font-semibold">{product.name}</p>
            <Price shop={shop} product={product} />
          </div>
        </div>
        {product.description && <p className="mb-5 whitespace-pre-line leading-relaxed text-slate">{product.description}</p>}
        <div className="mb-6"><Terms shop={shop} /></div>
        <OrderForm key={product.id} shop={shop} product={product} title={props.heading} />
      </div>
    </section>
  );
}

function Benefits({ section: { variant, props }, data }: PartProps<'benefits'>) {
  const items = props.items.filter((i) => i.title || i.text);
  if (variant === 'list') {
    return (
      <Wrap heading={props.heading}>
        <ul className="divide-y divide-line">
          {items.map((i, n) => (
            <li key={n} className="grid gap-1 py-5 sm:grid-cols-[1fr_1.6fr] sm:gap-8">
              <span className="text-[21px] font-semibold tracking-[-0.022em]">{i.title}</span>
              <span className="whitespace-pre-line text-[17px] leading-[1.55] text-muted">{i.text}</span>
            </li>
          ))}
        </ul>
      </Wrap>
    );
  }
  const steps = variant === 'steps';
  const List = steps ? 'ol' : 'ul';
  return (
    <Wrap heading={props.heading}>
      <List className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 lg:gap-10">
        {items.map((i, n) => (
          <li key={n} className={steps ? 'flex gap-4' : ''}>
            {steps && (
              <span aria-hidden className="flex size-9 shrink-0 items-center justify-center rounded-full bg-brand-tint font-semibold tabular-nums text-brand">
                {localDigits(n + 1, data.shop.language)}
              </span>
            )}
            <span>
              <span className="block text-[21px] font-semibold tracking-[-0.022em]">{i.title}</span>
              <span className="mt-1.5 block whitespace-pre-line text-[17px] leading-[1.55] text-muted">{i.text}</span>
            </span>
          </li>
        ))}
      </List>
    </Wrap>
  );
}

function TextBlock({ section: { variant, props }, data }: PartProps<'text'>) {
  const image = variant === 'image' && props.imageId ? data.images[props.imageId] : undefined;
  const body = <p className="max-w-prose whitespace-pre-line text-[19px] leading-[1.6] tracking-[-0.01em] text-muted">{props.text}</p>;
  if (!image) return <Wrap heading={props.heading} narrow>{body}</Wrap>;
  return (
    <section className="mx-auto grid max-w-[1240px] items-center gap-8 px-4 py-10 sm:px-6 sm:py-20 md:grid-cols-2 md:gap-14">
      <Photo image={image} className="aspect-[4/5] w-full rounded-2xl bg-paper object-cover" />
      <div>
        {props.heading && <h2 className="mb-5 text-balance text-[1.75rem] font-semibold leading-[1.1] tracking-[-0.035em] sm:text-[2.75rem]">{props.heading}</h2>}
        {body}
      </div>
    </section>
  );
}

function Photos({ section: { variant, props }, data }: PartProps<'gallery'>) {
  const chosen = props.imageIds.flatMap((id) => data.images[id] ?? []);
  const photos = chosen.length ? chosen : (data.product?.images.slice(1) ?? []);
  const strip = variant === 'strip';
  return (
    <Wrap heading={props.heading}>
      <ul className={strip ? 'flex snap-x gap-4 overflow-x-auto pb-2' : 'grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3'}>
        {photos.map((image) => (
          <li key={image.id} className={strip ? 'w-64 shrink-0 snap-start sm:w-80' : ''}>
            <Photo image={image} className={`w-full rounded-2xl bg-paper object-cover ${strip ? 'aspect-[4/5]' : 'aspect-square'}`} />
          </li>
        ))}
      </ul>
    </Wrap>
  );
}
