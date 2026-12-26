'use client';

import { SCENES, type Language, type SceneId } from '@sellora/shared';
import { useState } from 'react';
import type { Image } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { AiBox, AiCost, AiProgress, Warnings, useAiJob, type AiOverview } from './ai';
import { Button, ErrorNote, inputClass } from './ui';

/** Writes or improves the description. The seller's own text comes back with one click. */
export function WriteDescription({ ai, name, text, imageIds, language, onText }: { ai: AiOverview | null; name: string; text: string; imageIds: string[]; language: Language; onText: (text: string) => void }) {
  const t = useT();
  const [before, setBefore] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<{ quote: string; why: string }[]>([]);
  const state = useAiJob(({ result }) => {
    if (!result?.text) return;
    setBefore(text);
    setWarnings(result.warnings);
    onText(result.text);
  });
  if (!ai?.on) return null;
  return (
    <div className="flex flex-col gap-3">
      {state.busy ? (
        <AiProgress type="rewrite" job={state.job} />
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <Button kind="secondary" onClick={() => state.start({ type: 'rewrite', what: 'description', name, text, imageIds: imageIds.slice(0, 2), productId: null, language, notes: '' })}>
            {text.trim() ? t('Improve with AI') : t('Write with AI')}
          </Button>
          {before !== null && <button type="button" onClick={() => { onText(before); setBefore(null); setWarnings([]); }} className="text-sm font-semibold text-slate hover:text-ink">{t('Bring my text back')}</button>}
          <AiCost type="rewrite" ai={ai} />
        </div>
      )}
      <ErrorNote>{state.error && t(state.error)}</ErrorNote>
      <Warnings items={warnings} />
    </div>
  );
}

/** Takes the background away or puts the product somewhere new. The original photo stays. */
export function PhotoTools({ ai, images, onImage, onClose }: { ai: AiOverview | null; images: Image[]; onImage: (image: Image, from: string) => void; onClose: () => void }) {
  const t = useT();
  const [from, setFrom] = useState(images[0]!.id);
  const [scene, setScene] = useState<SceneId | 'none'>('none');
  const [notes, setNotes] = useState('');
  const state = useAiJob(({ result }) => result?.image && onImage(result.image, from));
  const type = scene === 'none' ? 'cutout' : 'scene';
  const chip = (on: boolean) => `h-10 rounded-lg border px-3.5 text-sm font-semibold ${on ? 'border-brand bg-brand text-white' : 'border-line bg-white text-slate hover:border-muted'}`;
  return (
    <AiBox type={type} title="Change the background" text="Your product stays as it is. The new photo is added next to the original." ai={ai} state={state}>
      <div className="flex flex-wrap gap-2">
        {images.map((image, i) => (
          <button key={image.id} type="button" aria-pressed={from === image.id} aria-label={t('Photo {n}', { n: i + 1 })} onClick={() => setFrom(image.id)} className={`size-16 overflow-hidden rounded-xl border-2 ${from === image.id ? 'border-brand' : 'border-transparent'}`}>
            {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
            <img src={image.thumbUrl} alt="" className="size-full object-cover" />
          </button>
        ))}
      </div>
      <div role="group" aria-label={t('Background')} className="flex flex-wrap gap-2">
        <button type="button" aria-pressed={scene === 'none'} onClick={() => setScene('none')} className={chip(scene === 'none')}>{t('Plain white')}</button>
        {(Object.keys(SCENES) as SceneId[]).map((id) => (
          <button key={id} type="button" aria-pressed={scene === id} onClick={() => setScene(id)} className={chip(scene === id)}>{t(SCENES[id].en)}</button>
        ))}
      </div>
      {scene !== 'none' && <input aria-label={t('What should be in the picture?')} placeholder={t('Anything special? For example: a blue tablecloth')} maxLength={200} className={inputClass} value={notes} onChange={(e) => setNotes(e.target.value)} />}
      <div className="flex gap-2">
        <Button onClick={() => state.start(scene === 'none' ? { type: 'cutout', imageId: from } : { type: 'scene', imageId: from, scene, notes })}>{t('Make the photo')}</Button>
        <Button kind="secondary" onClick={onClose}>{t('Close')}</Button>
      </div>
    </AiBox>
  );
}
