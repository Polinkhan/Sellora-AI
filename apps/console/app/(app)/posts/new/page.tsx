'use client';

import { type Language } from '@sellora/shared';
import { Check } from 'lucide-react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useState } from 'react';
import { AiBox, useAi, useAiJob } from '@/components/ai';
import { BackArrow, Button, Card, Empty, ErrorNote, Field, PageHeader, Thumb, backClass, buttonClass, inputClass, chipClass } from '@/components/ui';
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
        <ul className="-m-2 grid max-h-[30rem] grid-cols-2 gap-x-4 gap-y-6 overflow-y-auto p-2 sm:grid-cols-4 lg:grid-cols-5">
          {live.map((p) => (
            <li key={p.id}>
              <button type="button" aria-pressed={chosen === p.id} disabled={state.busy} onClick={() => setChosen(p.id)} className="group flex w-full flex-col gap-2.5 text-left">
                <span className="relative block w-full">
                  <Thumb src={p.images[0]?.thumbUrl} className={`aspect-square w-full rounded-[20px] transition-shadow duration-200 ${chosen === p.id ? 'shadow-[0_0_0_3px_var(--color-surface),0_0_0_6px_var(--color-brand)]' : 'group-hover:brightness-95'}`} />
                  {chosen === p.id && <span aria-hidden className="absolute right-2.5 top-2.5 grid size-7 animate-in place-items-center rounded-full bg-brand text-on-brand"><Check size={17} strokeWidth={2.8} /></span>}
                </span>
                <span className="min-w-0 max-w-full px-0.5">
                  <span className="block truncate text-[15px] font-medium">{p.name}</span>
                  <span className="block text-sm text-muted">{formatTaka(p.price)}</span>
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
              return <button key={label} type="button" aria-pressed={on} onClick={() => setPicked(value)} className={chipClass(on)}>{t(label)}</button>;
            })}
          </div>
          <Field label={t('Anything to mention?')} hint={t('Optional. For example: Eid offer, new colours.')}>
            <input className={inputClass} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
          </Field>
          <Button className="self-start" onClick={() => state.start({ type: 'posts', productId: product.id, languages, notes })}>{t('Make the post')}</Button>
        </AiBox>
      )}
      {product && !state.busy && (
        <p className="text-[15px] leading-6 text-muted">
          {t('Rather write it yourself?')} <button type="button" onClick={byHand} className="text-brand hover:underline">{t('Start with the photos, price and link')}</button>
        </p>
      )}
    </>
  );
}

export default function NewPostPage() {
  return <Suspense><NewPost /></Suspense>;
}
