'use client';

import { X } from 'lucide-react';
import { MAX_ITEMS, MAX_UPLOAD_BYTES, youtubeId, type Section, type SectionType } from '@sellora/shared';
import { useRef, useState } from 'react';
import { api, errorMessage, type Image, type Images } from '@/lib/api';
import { useShop } from '@/lib/shop';
import { useT } from '@/lib/i18n';
import { Button, Field, inputClass } from './ui';

export const SECTION_NAMES: Record<SectionType, string> = {
  hero: 'Top banner',
  products: 'Products',
  buy: 'Product and order form',
  order: 'Order form',
  benefits: 'Benefits',
  text: 'Text',
  gallery: 'Photos',
  video: 'Video',
  reviews: 'Reviews',
  faq: 'Questions',
  promise: 'Promise',
  comparison: 'Comparison table',
  countdown: 'Offer countdown',
};

export const VARIANT_NAMES: Record<string, string> = {
  split: 'Side by side',
  cover: 'Full photo',
  center: 'Centred',
  grid: 'Grid',
  large: 'Large photos',
  card: 'Card',
  columns: 'Columns',
  list: 'List',
  steps: 'Numbered steps',
  plain: 'Words only',
  image: 'With a photo',
  strip: 'Sideways strip',
  wide: 'Wide',
  cards: 'Cards',
  band: 'Colour band',
  table: 'Table',
};

type FieldSpec =
  | { kind: 'line' | 'text' | 'image' | 'images' | 'video' | 'time'; key: string; label: string; hint?: string }
  | { kind: 'items'; key: string; label: string; add: string; fields: { key: string; label: string; long?: boolean }[]; hint?: string };

const heading: FieldSpec = { kind: 'line', key: 'heading', label: 'Heading' };

/** What the editor shows for each section. Adding a section to @sellora/shared means adding its fields here. */
const FIELDS: Record<SectionType, FieldSpec[]> = {
  hero: [
    { ...heading, hint: 'Leave empty to use the shop or product name.' },
    { kind: 'text', key: 'text', label: 'Text' },
    { kind: 'line', key: 'button', label: 'Button', hint: 'Leave empty for no button.' },
    { kind: 'image', key: 'imageId', label: 'Photo', hint: 'Without one, a product photo is used.' },
  ],
  products: [heading],
  buy: [],
  order: [{ ...heading, hint: 'Leave empty for the standard heading.' }],
  benefits: [
    heading,
    { kind: 'items', key: 'items', label: 'Benefits', add: 'Add benefit', fields: [{ key: 'title', label: 'Title' }, { key: 'text', label: 'Text', long: true }] },
  ],
  text: [heading, { kind: 'text', key: 'text', label: 'Text' }, { kind: 'image', key: 'imageId', label: 'Photo', hint: 'Shown with the "With a photo" layout.' }],
  gallery: [heading, { kind: 'images', key: 'imageIds', label: 'Photos', hint: "On a product page you can leave this empty to show the product's other photos." }],
  video: [heading, { kind: 'video', key: 'url', label: 'YouTube link' }],
  reviews: [
    heading,
    {
      kind: 'items', key: 'items', label: 'Reviews', add: 'Add review',
      hint: 'Only add words real buyers sent you, with their permission.',
      fields: [{ key: 'text', label: 'What they said', long: true }, { key: 'name', label: 'Name' }],
    },
  ],
  faq: [
    heading,
    { kind: 'items', key: 'items', label: 'Questions', add: 'Add question', fields: [{ key: 'question', label: 'Question' }, { key: 'answer', label: 'Answer', long: true }] },
  ],
  promise: [heading, { kind: 'text', key: 'text', label: 'Text', hint: 'For example your return policy. Only promise what you will do.' }],
  comparison: [
    heading,
    { kind: 'line', key: 'ours', label: 'Name of your column', hint: 'Leave empty to use your shop name.' },
    { kind: 'line', key: 'others', label: 'Name of the other column', hint: 'For example "Others". Don\'t name another brand.' },
    { kind: 'items', key: 'items', label: 'Rows', add: 'Add row', fields: [{ key: 'title', label: 'What you compare' }, { key: 'ours', label: 'Yours' }, { key: 'others', label: 'The others' }] },
  ],
  countdown: [heading, { kind: 'time', key: 'endsAt', label: 'Offer ends', hint: 'The section disappears when the time is up.' }],
};

type Props = {
  section: Section;
  images: Images;
  /** Only what changed. */
  onChange: (values: Record<string, unknown>) => void;
  onImage: (image: Image) => void;
};

export function SectionFields({ section, images, onChange, onImage }: Props) {
  const t = useT();
  const props = section.props as Record<string, unknown>;
  const fields = FIELDS[section.type];
  const set = (key: string, value: unknown) => onChange({ [key]: value });
  if (!fields.length) return <p className="text-[15px] leading-6 text-muted">{t('The name, price, photos and text come from the product itself.')}</p>;

  return (
    <div className="flex flex-col gap-4">
      {fields.map((f) => {
        const value = props[f.key];
        switch (f.kind) {
          case 'line':
            return <Field key={f.key} label={t(f.label)} hint={f.hint && t(f.hint)}><input className={inputClass} maxLength={120} value={String(value ?? '')} onChange={(e) => set(f.key, e.target.value)} /></Field>;
          case 'text':
            return <Field key={f.key} label={t(f.label)} hint={f.hint && t(f.hint)}><Area maxLength={section.type === 'text' ? 3000 : 600} value={String(value ?? '')} onChange={(v) => set(f.key, v)} /></Field>;
          case 'video': {
            const url = String(value ?? '');
            return (
              <Field key={f.key} label={t(f.label)} error={url && !youtubeId(url) ? 'Paste a link to a YouTube video.' : undefined}>
                <input className={inputClass} maxLength={200} placeholder="https://youtu.be/…" value={url} onChange={(e) => set(f.key, e.target.value)} />
              </Field>
            );
          }
          case 'time':
            return <Field key={f.key} label={t(f.label)} hint={f.hint && t(f.hint)}><input type="datetime-local" className={inputClass} value={toLocal(value as string | null)} onChange={(e) => set(f.key, e.target.value ? new Date(e.target.value).toISOString() : null)} /></Field>;
          case 'image':
            return <Photos key={f.key} label={t(f.label)} hint={f.hint && t(f.hint)} max={1} ids={value ? [String(value)] : []} images={images} onImage={onImage} onChange={(ids) => set(f.key, ids[0] ?? null)} />;
          case 'images':
            return <Photos key={f.key} label={t(f.label)} hint={f.hint && t(f.hint)} max={MAX_ITEMS} ids={value as string[]} images={images} onImage={onImage} onChange={(ids) => set(f.key, ids)} />;
          case 'items': {
            const items = value as Record<string, string>[];
            return (
              <fieldset key={f.key} className="flex flex-col gap-3">
                <legend className="mb-1.5 text-sm font-semibold">{t(f.label)}</legend>
                {f.hint && <p className="text-sm text-muted">{t(f.hint)}</p>}
                {items.map((item, i) => (
                  <div key={i} className="flex flex-col gap-2 rounded-2xl bg-field p-3">
                    {f.fields.map((x) => {
                      const change = (v: string) => set(f.key, items.map((y, n) => (n === i ? { ...y, [x.key]: v } : y)));
                      const common = { 'aria-label': `${t(x.label)} ${i + 1}`, placeholder: t(x.label), value: item[x.key] ?? '' };
                      return x.long ? <Area key={x.key} {...common} maxLength={600} rows={2} onChange={change} /> : <input key={x.key} {...common} maxLength={120} className={inputClass} onChange={(e) => change(e.target.value)} />;
                    })}
                    <button type="button" onClick={() => set(f.key, items.filter((_, n) => n !== i))} className="self-end text-sm font-semibold text-slate hover:text-danger">{t('Remove')}</button>
                  </div>
                ))}
                {items.length < MAX_ITEMS && (
                  <Button kind="secondary" className="self-start" onClick={() => set(f.key, [...items, Object.fromEntries(f.fields.map((x) => [x.key, '']))])}>{t(f.add)}</Button>
                )}
              </fieldset>
            );
          }
        }
      })}
    </div>
  );
}

function Area({ onChange, rows = 4, ...props }: { value: string; maxLength: number; rows?: number; placeholder?: string; 'aria-label'?: string; onChange: (v: string) => void }) {
  return <textarea {...props} rows={rows} className={`${inputClass} h-auto py-2.5`} onChange={(e) => onChange(e.target.value)} />;
}

/** ISO time → what a datetime-local field expects, in the seller's own time zone. */
function toLocal(iso: string | null): string {
  if (!iso) return '';
  const d = new Date(iso);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

type PhotosProps = { label: string; hint?: string; max: number; ids: string[]; images: Images; onChange: (ids: string[]) => void; onImage: (image: Image) => void };

export function Photos({ label, hint, max, ids, images, onChange, onImage }: PhotosProps) {
  const t = useT();
  const { shop } = useShop();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  /** An upload takes a while, and a photo may be removed meanwhile. */
  const now = useRef(ids);
  now.current = ids;

  async function upload(files: File[]) {
    setBusy(true);
    setError('');
    const added: string[] = [];
    try {
      for (const file of files.slice(0, max - (max === 1 ? 0 : ids.length))) {
        if (file.size > MAX_UPLOAD_BYTES) {
          setError(t('{name} is larger than 10 MB.', { name: file.name }));
          continue;
        }
        const body = new FormData();
        body.append('file', file);
        const image = await api<Image>(`/shops/${shop.id}/media`, { method: 'POST', body });
        onImage(image);
        added.push(image.id);
      }
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      if (added.length) onChange(max === 1 ? added : [...now.current, ...added]);
    }
  }

  return (
    <div className="flex flex-col gap-1.5">
      <p className="text-sm font-semibold">{label}</p>
      <div className="flex flex-wrap gap-2">
        {ids.map((id, i) => (
          <span key={id} className="relative size-20 overflow-hidden rounded-2xl bg-field">
            {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
            {images[id] && <img src={images[id].thumbUrl} alt={`${label} ${i + 1}`} className="size-full object-cover" />}
            <button type="button" aria-label={t('Remove photo {n}', { n: i + 1 })} onClick={() => onChange(ids.filter((x) => x !== id))} className="absolute right-1 top-1 flex size-7 items-center justify-center rounded-full bg-surface leading-none hover:text-danger"><X aria-hidden size={17} /></button>
          </span>
        ))}
        {(max === 1 || ids.length < max) && (
          <label className="flex size-20 cursor-pointer items-center justify-center rounded-xl border border-dashed border-muted text-center text-xs font-semibold text-slate focus-within:border-brand hover:border-brand hover:text-brand">
            {busy ? t('Uploading…') : max === 1 && ids.length ? t('Change') : t('Add photo')}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              multiple={max > 1}
              disabled={busy}
              className="sr-only"
              onChange={(e) => {
                const files = [...(e.target.files ?? [])];
                e.target.value = '';
                if (files.length) void upload(files);
              }}
            />
          </label>
        )}
      </div>
      {error ? <p className="text-sm font-medium text-danger">{t(error)}</p> : hint && <p className="text-sm text-muted">{hint}</p>}
    </div>
  );
}
