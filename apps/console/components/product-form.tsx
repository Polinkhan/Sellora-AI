'use client';

import { ImagePlus, X } from 'lucide-react';
import { MAX_IMAGES, MAX_UPLOAD_BYTES, paisaToTaka, takaToPaisa, toAsciiDigits, type ProductStatus } from '@sellora/shared';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';
import { ApiError, api, errorMessage, type Category, type Image, type Product, type ShopSettings } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';
import { useAi } from './ai';
import { PhotoTools, WriteDescription } from './product-ai';
import { BackArrow, Button, Card, ErrorNote, Field, PageHeader, TakaInput, backClass, buttonClass, inputClass } from './ui';

type VariantRow = { key: string; id?: string; name: string; price: string; stock: string; savedStock?: string };

const stockValue = (s: string) => (s.trim() === '' ? null : Number(toAsciiDigits(s.trim())));
const stockString = (n: number | null) => (n === null ? '' : String(n));
const validStock = (s: string) => /^\d*$/.test(toAsciiDigits(s.trim()));
const toRows = (p?: Product): VariantRow[] =>
  p?.variants.map((v) => ({ key: v.id, id: v.id, name: v.name, price: paisaToTaka(v.price), stock: stockString(v.stock), savedStock: stockString(v.stock) })) ?? [];

export function ProductForm({ product, onSaved }: { product?: Product; onSaved?: (p: Product) => void }) {
  const router = useRouter();
  const { shop, canEdit } = useShop();
  const [name, setName] = useState(product?.name ?? '');
  const [description, setDescription] = useState(product?.description ?? '');
  const [price, setPrice] = useState(paisaToTaka(product?.price));
  const [comparePrice, setComparePrice] = useState(paisaToTaka(product?.comparePrice));
  const [stock, setStock] = useState(stockString(product?.stock ?? null));
  const [categoryId, setCategoryId] = useState(product?.categoryId ?? '');
  const { data: categories } = useShopData<Category[]>('/categories');
  const [images, setImages] = useState<Image[]>(product?.images ?? []);
  const [variants, setVariants] = useState<VariantRow[]>(toRows(product));
  const t = useT();
  const ai = useAi();
  const { data: settings } = useShopData<ShopSettings>('/settings');
  const [tools, setTools] = useState(false);
  const [photoNote, setPhotoNote] = useState('');
  const [uploading, setUploading] = useState(0);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  async function upload(files: File[]) {
    setError('');
    setPhotoNote('');
    const chosen = files.slice(0, MAX_IMAGES - images.length);
    if (chosen.length < files.length) setError(t('A product can have up to {n} photos.', { n: MAX_IMAGES }));
    for (const file of chosen) {
      if (file.size > MAX_UPLOAD_BYTES) {
        setError(t('{name} is larger than 10 MB.', { name: file.name }));
        continue;
      }
      setUploading((n) => n + 1);
      try {
        const body = new FormData();
        body.append('file', file);
        const image = await api<Image & { warning: string | null }>(`/shops/${shop.id}/media`, { method: 'POST', body });
        if (image.warning) setPhotoNote(image.warning);
        setImages((list) => [...list, image]);
      } catch (e) {
        setError(errorMessage(e));
      } finally {
        setUploading((n) => n - 1);
      }
    }
  }

  function setVariant(key: string, change: Partial<VariantRow>) {
    setVariants((rows) => rows.map((r) => (r.key === key ? { ...r, ...change } : r)));
  }

  async function save(status: ProductStatus) {
    const found: Record<string, string> = {};
    const paisa = takaToPaisa(price);
    const compare = comparePrice.trim() ? takaToPaisa(comparePrice) : null;
    if (name.trim().length < 2) found.name = 'Enter a product name.';
    if (!paisa) found.price = 'Enter the price in taka, like 1250.';
    if (comparePrice.trim() && !compare) found.comparePrice = 'Enter an amount in taka, or leave it empty.';
    if (!variants.length && !validStock(stock)) found.stock = 'Enter a whole number, or leave it empty.';
    for (const v of variants) {
      if (!v.name.trim()) found.variants = 'Name each option, like "Red, L".';
      else if ((v.price.trim() && !takaToPaisa(v.price)) || !validStock(v.stock)) found.variants = t('Check the price and stock of {name}.', { name: v.name });
    }
    setErrors(found);
    setNotice('');
    setError('');
    if (Object.keys(found).length) return;

    setBusy(true);
    try {
      const body = {
        name,
        description,
        price: paisa,
        comparePrice: compare,
        status,
        categoryId: categoryId || null,
        imageIds: images.map((i) => i.id),
        // Unchanged stock is left out, so saving can't undo a sale made while this page was open.
        ...(!variants.length && (!product || stock !== stockString(product.stock)) ? { stock: stockValue(stock) } : {}),
        variants: variants.map((v) => ({
          id: v.id,
          name: v.name,
          price: v.price.trim() ? takaToPaisa(v.price) : null,
          ...(v.stock !== v.savedStock ? { stock: stockValue(v.stock) } : {}),
        })),
      };
      const saved = await api<Product>(`/shops/${shop.id}/products${product ? `/${product.id}` : ''}`, {
        method: product ? 'PATCH' : 'POST',
        body: JSON.stringify(body),
      });
      if (!product) return router.replace(`/products/${saved.id}`);
      setStock(stockString(saved.stock));
      setVariants(toRows(saved));
      setNotice(status === 'archived' ? 'Archived. Buyers can no longer see it.' : 'Saved.');
      onSaved?.(saved);
    } catch (e) {
      if (e instanceof ApiError && e.fields.length) {
        setErrors(Object.fromEntries(e.fields.map((f) => [f.field.split('.')[0], f.message])));
      } else setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void save(product && product.status !== 'archived' ? product.status : 'active');
  };

  const link = product && `${shop.url}/p/${product.slug}`;
  const waiting = busy || uploading > 0;

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <Link href="/products" className={backClass}><BackArrow />{t('Back to products')}</Link>
      <PageHeader
        title={product ? product.name : t('Add product')}
        note={product && t({ active: 'Live in your shop', draft: 'Hidden from buyers', archived: 'Archived' }[product.status])}
      >
        {product && canEdit && product.status !== 'archived' && <Link href={`/posts/new?product=${product.id}`} className={buttonClass('secondary')}>{t('Make a post')}</Link>}
        {product && canEdit && product.status !== 'archived' && <Link href={`/design/${product.id}`} className={buttonClass('secondary')}>{t('Design the page')}</Link>}
        {product?.status === 'active' && (
          <a href={link} target="_blank" rel="noreferrer" className={buttonClass('secondary')}>{t('View in shop')}</a>
        )}
      </PageHeader>
      <ErrorNote>{error}</ErrorNote>
      {Object.keys(errors).length > 0 && !error && <ErrorNote>{t('Check the highlighted fields.')}</ErrorNote>}
      {notice && <p role="status" className="rounded-xl bg-brand-tint px-4 py-3 text-sm font-medium text-brand">{t(notice)}</p>}

      <div className="flex flex-col gap-6 lg:grid lg:grid-cols-[1.7fr_1fr] lg:items-start">
      <fieldset disabled={!canEdit} className="contents min-w-0 lg:flex lg:flex-col lg:gap-6">
        <Card title={t('Photos')}>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {images.map((image, i) => (
              <div key={image.id} className="relative aspect-square overflow-hidden rounded-xl bg-paper">
                {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
                <img src={image.thumbUrl} alt={t('Photo {n}', { n: i + 1 })} className="size-full object-cover" />
                <button
                  type="button"
                  aria-label={t('Remove photo {n}', { n: i + 1 })}
                  onClick={() => setImages(images.filter((x) => x.id !== image.id))}
                  className="absolute right-1.5 top-1.5 flex size-8 items-center justify-center rounded-full bg-white text-lg leading-none text-ink hover:text-danger"
                >
                  <X aria-hidden size={17} />
                </button>
                {i === 0 ? (
                  <span className="absolute bottom-1.5 left-1.5 rounded-full bg-white px-2 py-0.5 text-xs font-semibold">{t('Main')}</span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setImages([image, ...images.filter((x) => x.id !== image.id)])}
                    className="absolute bottom-1.5 left-1.5 rounded-full bg-white px-2 py-0.5 text-xs font-semibold hover:text-brand"
                  >
                    {t('Make main')}
                  </button>
                )}
              </div>
            ))}
            {images.length < MAX_IMAGES && (
              <label className="flex aspect-square cursor-pointer flex-col items-center justify-center gap-1 rounded-xl border border-dashed border-muted/60 bg-paper text-center text-sm font-semibold text-slate focus-within:border-brand hover:border-brand hover:text-brand">
                <ImagePlus aria-hidden size={22} strokeWidth={1.7} />
                {uploading ? t('Uploading…') : t('Add photos')}
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  multiple
                  className="sr-only"
                  disabled={uploading > 0}
                  onChange={(e) => {
                    const files = [...(e.target.files ?? [])];
                    e.target.value = '';
                    void upload(files);
                  }}
                />
              </label>
            )}
          </div>
          <p className="text-sm text-muted">{t('Up to {n} photos. The main photo shows in your shop and in shared links.', { n: MAX_IMAGES })}</p>
          {photoNote && <p role="status" className="rounded-xl bg-paper px-4 py-3 text-sm">{t(photoNote)}</p>}
          {canEdit && ai?.on && images.length > 0 && images.length < MAX_IMAGES &&
            (tools ? (
              <PhotoTools ai={ai} images={images} onClose={() => setTools(false)} onImage={(image, from) => setImages((list) => list.flatMap((x) => (x.id === from ? [x, image] : [x])))} />
            ) : (
              <Button kind="secondary" className="self-start" onClick={() => setTools(true)}>{t('Change a background with AI')}</Button>
            ))}
        </Card>

        <Card title={t('Details')}>
          <Field label={t('Product name')} error={errors.name}>
            <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} />
          </Field>
          {!!categories?.length && (
            <Field label={t('Category')} hint={t('Buyers can browse your shop by category.')} error={errors.categoryId}>
              <select className={inputClass} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                <option value="">{t('No category')}</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </select>
            </Field>
          )}
          <Field label={t('Description')} hint={t("Material, size, what's in the box. Buyers see this below the price.")} error={errors.description}>
            <textarea rows={5} className={`${inputClass} h-auto py-3`} value={description} onChange={(e) => setDescription(e.target.value)} />
          </Field>
          {canEdit && <WriteDescription ai={ai} name={name} text={description} imageIds={images.map((i) => i.id)} language={settings?.language ?? 'bn'} onText={setDescription} />}
        </Card>

        <div className="order-2 lg:order-none">
        <Card title={t('Options')}>
          <p className="text-sm text-slate">{t('For sizes or colours. Buyers pick one when they order. Leave the price empty to use the main price.')}</p>
          {errors.variants && <p className="text-sm font-medium text-danger">{t(errors.variants)}</p>}
          {variants.map((v) => (
            <div key={v.key} className="grid grid-cols-[1fr_1fr_auto] items-center gap-2 sm:grid-cols-[2fr_1fr_1fr_auto]">
              <input aria-label={t('Option name')} placeholder={t('Red, L')} className={`${inputClass} col-span-3 sm:col-span-1`} value={v.name} onChange={(e) => setVariant(v.key, { name: e.target.value })} />
              <TakaInput aria-label={t('Option price')} placeholder={price || t('Price')} value={v.price} onChange={(e) => setVariant(v.key, { price: e.target.value })} />
              <input aria-label={t('Option stock')} placeholder={t('Stock')} inputMode="numeric" className={inputClass} value={v.stock} onChange={(e) => setVariant(v.key, { stock: e.target.value })} />
              <button type="button" aria-label={t('Remove {name}', { name: v.name || t('option') })} onClick={() => setVariants(variants.filter((x) => x.key !== v.key))} className="flex size-11 items-center justify-center rounded-xl text-xl text-muted hover:text-danger"><X aria-hidden size={17} /></button>
            </div>
          ))}
          <Button kind="secondary" className="self-start" onClick={() => setVariants([...variants, { key: crypto.randomUUID(), name: '', price: '', stock: '' }])}>
            {t('Add option')}
          </Button>
        </Card>
        </div>
      </fieldset>
      <div className="contents lg:sticky lg:top-6 lg:flex lg:flex-col lg:gap-6">
        <fieldset disabled={!canEdit} className="order-1 min-w-0 lg:order-none">
        <Card title={t('Price and stock')}>
          <div className="grid gap-4 sm:grid-cols-3 lg:grid-cols-1">
            <Field label={t('Price')} error={errors.price}>
              <TakaInput value={price} onChange={(e) => setPrice(e.target.value)} />
            </Field>
            <Field label={t('Old price')} hint={t('Optional. Shown crossed out.')} error={errors.comparePrice}>
              <TakaInput value={comparePrice} onChange={(e) => setComparePrice(e.target.value)} />
            </Field>
            {!variants.length && (
              <Field label={t('Stock')} hint={t("Leave empty if you don't count it.")} error={errors.stock}>
                <input inputMode="numeric" className={inputClass} value={stock} onChange={(e) => setStock(e.target.value)} />
              </Field>
            )}
          </div>
        </Card>
        </fieldset>
      {canEdit && (
        <div className="order-3 flex flex-wrap gap-2 lg:order-none">
          <Button type="submit" disabled={waiting}>
            {busy ? t('Saving…') : !product ? t('Add to shop') : product.status === 'archived' ? t('Bring back to shop') : t('Save changes')}
          </Button>
          {!product && <Button kind="secondary" disabled={waiting} onClick={() => save('draft')}>{t('Save hidden')}</Button>}
          {product?.status === 'draft' && <Button kind="secondary" disabled={waiting} onClick={() => save('active')}>{t('Show in shop')}</Button>}
          {product?.status === 'active' && <Button kind="secondary" disabled={waiting} onClick={() => save('draft')}>{t('Hide from shop')}</Button>}
          {product && product.status !== 'archived' && <Button kind="danger" disabled={waiting} onClick={() => save('archived')}>{t('Archive')}</Button>}
        </div>
      )}
      </div>
      </div>
    </form>
  );
}
