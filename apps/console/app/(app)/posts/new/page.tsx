'use client';

import { type Language } from '@sellora/shared';
import { ImageIcon } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AiBox, useAi, useAiJob } from '@/components/ai';
import { BackArrow, Button, Card, Empty, ErrorNote, Field, PageHeader, backClass, buttonClass, inputClass } from '@/components/ui';
import { api, errorMessage, type Product, type ShopSettings } from '@/lib/api';
import { useT, formatTaka } from '@/lib/i18n';
import type { Post } from '@/lib/posts';
import { useShop, useShopData } from '@/lib/shop';

const LANGUAGES: [string, Language[]][] = [['Bangla', ['bn']], ['English', ['en']], ['Both', ['bn', 'en']]];

function NewPost() {
  const t = useT();
  const router = useRouter();
  const asked = useSearchParams().get('product');
  const { shop } = useShop();
  const ai = useAi();
  const { data: products, error } = useShopData<Product[]>('/products');
  const { data: settings } = useShopData<ShopSettings>('/settings');
  const [chosen, setChosen] = useState<string | null>(asked);
  const [picked, setPicked] = useState<Language[] | null>(null);
  const [notes, setNotes] = useState('');
  const [failed, setFailed] = useState('');
  const state = useAiJob(({ result }) => router.push(`/posts/${result!.postId}`));

  const live = products?.filter((p) => p.status !== 'archived') ?? [];
  const product = live.find((p) => p.id === chosen);
  const languages = picked ?? [settings?.language ?? 'bn'];

  async function byHand() {
    setFailed('');
    try {
      const post = await api<Post>(`/shops/${shop.id}/posts`, { method: 'POST', body: JSON.stringify({ productId: chosen }) });
      router.push(`/posts/${post.id}`);
    } catch (e) {
      setFailed(errorMessage(e));
    }
  }

  if (products && !live.length) {
    return (
      <Empty title={t('Add a product first')} text={t('A post is made from a product: its photos, its price and its order link.')}>
        <Link href="/products/new" className={buttonClass()}>{t('Add product')}</Link>
      </Empty>
    );
  }
  return (
    <>
      <Link href="/posts" className={backClass}><BackArrow />{t('Back to posts')}</Link>
      <PageHeader title={t('New post')} />
      <ErrorNote>{error || failed}</ErrorNote>
      <Card title={t('Which product?')}>
        <ul className="grid max-h-96 grid-cols-2 gap-2 overflow-y-auto sm:grid-cols-3">
          {live.map((p) => (
            <li key={p.id}>
              <button type="button" aria-pressed={chosen === p.id} disabled={state.busy} onClick={() => setChosen(p.id)} className={`flex w-full items-center gap-3 rounded-xl border-2 p-2 text-left ${chosen === p.id ? 'border-brand' : 'border-line hover:border-muted'}`}>
                <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-lg bg-paper">
                  {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
                  {p.images[0] ? <img src={p.images[0].thumbUrl} alt="" className="size-full object-cover" /> : <ImageIcon aria-hidden size={18} strokeWidth={1.6} className="text-muted" />}
                </span>
                <span className="min-w-0">
                  <span className="line-clamp-2 text-sm font-semibold leading-snug">{p.name}</span>
                  <span className="text-sm text-muted">{formatTaka(p.price)}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      </Card>
      {product && (
        <AiBox type="posts" title="Let AI make the post" text="You get three pictures and captions in three styles. Change anything before you share it." ai={ai} state={state}>
          <div role="group" aria-label={t('Language')} className="flex flex-wrap gap-2">
            {LANGUAGES.map(([label, value]) => {
              const on = value.join() === languages.join();
              return <button key={label} type="button" aria-pressed={on} onClick={() => setPicked(value)} className={`h-10 rounded-lg border px-3.5 text-sm font-semibold ${on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-slate hover:border-muted'}`}>{t(label)}</button>;
            })}
          </div>
          <Field label={t('Anything to mention?')} hint={t('Optional. For example: Eid offer, new colours.')}>
            <input className={inputClass} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <Button className="self-start" onClick={() => state.start({ type: 'posts', productId: product.id, languages, notes })}>{t('Make the post')}</Button>
        </AiBox>
      )}
      {product && !state.busy && (
        <p className="text-sm text-slate">
          {t('Rather write it yourself?')} <button type="button" onClick={byHand} className="font-semibold text-brand hover:underline">{t('Start with the photos, price and link')}</button>
        </p>
      )}
    </>
  );
}

export default function NewPostPage() {
  return <Suspense><NewPost /></Suspense>;
}
