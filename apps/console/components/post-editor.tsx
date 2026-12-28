'use client';

import { MAX_POST_IMAGES, POST_DESIGNS, TONES, type Caption, type PostDesign, type PostImageInput, type Tone } from '@sellora/shared';
import { Forward, Globe, MessageCircle, ThumbsUp } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { api, errorMessage, type Image } from '@/lib/api';
import { downloadBlob } from '@/lib/download';
import { useT } from '@/lib/i18n';
import type { Post, PostImage } from '@/lib/posts';
import { useShop } from '@/lib/shop';
import { Warnings } from './ai';
import { PublishCard } from './publish';
import { BackArrow, Badge, Button, Card, ErrorNote, Field, PageHeader, backClass, Initial, chipClass, dateTime, inputClass } from './ui';
import { POST_STATUS } from '@/lib/posts';

const LANGUAGE_NAMES = { bn: 'Bangla', en: 'English' } as const;

export function PostEditor({ post, onChange }: { post: Post; onChange: (post: Post) => void }) {
  const t = useT();
  const router = useRouter();
  const { shop } = useShop();
  const base = `/shops/${shop.id}/posts/${post.id}`;
  const [caption, setCaption] = useState(post.caption);
  const [editing, setEditing] = useState<string | 'new' | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const unsaved = useRef<string | null>(null);
  /** Saves run one after another, so an older caption can't land on top of a newer one. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const locked = post.status === 'published' || post.status === 'publishing';

  async function run(action: () => Promise<Post | void>) {
    setBusy(true);
    setError('');
    try {
      const next = await action();
      if (next) onChange(next);
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }
  const save = (values: { caption?: string; imageIds?: string[] }) => api<Post>(base, { method: 'PATCH', body: JSON.stringify(values) });

  /** Saves what was typed last. Gives the saved post, or null when there was nothing to save. */
  function saveCaption(): Promise<Post | null> {
    const run = queue.current.then(async () => {
      const text = unsaved.current;
      if (text === null) return null;
      setSaving(true);
      try {
        const next = await save({ caption: text });
        if (unsaved.current === text) unsaved.current = null;
        onChange(next);
        return next;
      } finally {
        setSaving(false);
      }
    });
    queue.current = run.catch(() => undefined);
    return run;
  }

  // The caption saves itself a moment after typing stops.
  useEffect(() => {
    if (unsaved.current === null) return;
    setSaving(true);
    const timer = setTimeout(() => void saveCaption().then(() => setError(''), (e) => setError(errorMessage(e))), 700);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only typing starts a save
  }, [caption]);

  // Leaving within that moment still saves.
  useEffect(() => () => {
    if (unsaved.current !== null) void save({ caption: unsaved.current }).catch(() => undefined);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- on leaving only
  }, []);

  function write(text: string) {
    unsaved.current = text;
    setCaption(text);
  }

  const languages = [...new Set(post.captions.map((c) => c.language))];
  const picked = post.captions.find((c) => c.text === caption);
  const [language, setLanguage] = useState(picked?.language ?? languages[0]);
  const take = (tone: Tone, lang = language) => {
    const found = post.captions.find((c: Caption) => c.tone === tone && c.language === lang);
    if (found) write(found.text);
  };

  return (
    <>
      <Link href="/posts" className={backClass}><BackArrow />{t('Back to posts')}</Link>
      <PageHeader title={post.product?.name ?? t('Post')} note={<><Badge tone={POST_STATUS[post.status].tone}>{t(POST_STATUS[post.status].label)}</Badge>{post.idea && <span className="ml-2">{t('Idea: {idea}', { idea: post.idea })}</span>}</>}>
        {!locked && <Button kind="danger" className="max-sm:!flex-none" disabled={busy} onClick={() => window.confirm(t('Delete this post?')) && run(async () => { await api(base, { method: 'DELETE' }); router.push('/posts'); })}>{t('Delete')}</Button>}
      </PageHeader>
      <ErrorNote>{error && t(error)}</ErrorNote>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex min-w-0 flex-col gap-5">
      <Card title={t('Pictures')}>
        <ul className="flex snap-x gap-3 overflow-x-auto pb-1">
          {post.images.map((image, i) => (
            <li key={image.id} className="w-52 shrink-0 snap-start sm:w-60">
              {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
              <img src={image.url} alt={image.design?.headline ?? t('Photo {n}', { n: i + 1 })} className="aspect-[4/5] w-full rounded-2xl bg-field object-cover" />
              {!locked && (
                <div className="mt-2.5 flex justify-between px-1 text-[15px]">
                  {image.design ? <button type="button" aria-expanded={editing === image.id} onClick={() => setEditing(editing === image.id ? null : image.id)} className="text-brand hover:underline">{t('Change')}</button> : <span />}
                  {i > 0 && <button type="button" disabled={busy} onClick={() => run(() => save({ imageIds: [image.id, ...post.images.filter((x) => x.id !== image.id).map((x) => x.id)] }))} className="text-slate hover:text-ink">{t('Put first')}</button>}
                  {post.images.length > 1 && <button type="button" disabled={busy} onClick={() => run(() => save({ imageIds: post.images.filter((x) => x.id !== image.id).map((x) => x.id) }))} className="text-slate hover:text-danger">{t('Remove')}</button>}
                </div>
              )}
            </li>
          ))}
        </ul>
        {!locked && post.product && post.images.length < MAX_POST_IMAGES && editing === null && (
          <Button kind="secondary" className="self-start" onClick={() => setEditing('new')}>{t('Add a picture')}</Button>
        )}
        {editing && post.product && (
          <DesignForm
            key={editing}
            image={post.images.find((i) => i.id === editing) ?? null}
            name={post.product.name}
            photos={post.product.images}
            busy={busy}
            onCancel={() => setEditing(null)}
            onSave={async (design) => {
              const ok = await run(() => api<Post>(`${base}/images${editing === 'new' ? '' : `/${editing}`}`, { method: editing === 'new' ? 'POST' : 'PUT', body: JSON.stringify(design) }));
              if (ok) setEditing(null);
            }}
          />
        )}
      </Card>

      <Card title={t('Caption')}>
        {post.captions.length > 0 && !locked && (
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            <div role="group" aria-label={t('Style')} className="flex gap-1.5">
              {(Object.keys(TONES) as Tone[]).map((tone) => <button key={tone} type="button" aria-pressed={picked?.tone === tone} onClick={() => take(tone)} className={chipClass(picked?.tone === tone)}>{t(TONES[tone])}</button>)}
            </div>
            {languages.length > 1 && (
              <div role="group" aria-label={t('Language')} className="flex gap-1.5">
                {languages.map((l) => <button key={l} type="button" aria-pressed={language === l} onClick={() => { setLanguage(l); take(picked?.tone ?? 'simple', l); }} className={chipClass(language === l)}>{t(LANGUAGE_NAMES[l])}</button>)}
              </div>
            )}
          </div>
        )}
        <textarea aria-label={t('Caption')} rows={11} maxLength={3000} readOnly={locked} className={`${inputClass} h-auto py-3 leading-relaxed`} value={caption} onChange={(e) => write(e.target.value)} />
        {!locked && <p role="status" className="text-sm text-muted">{unsaved.current !== null && error ? t('Not saved') : saving || unsaved.current !== null ? t('Saving…') : t('Saved')}</p>}
        <Warnings items={post.warnings} />
      </Card>

      <PublishCard post={post} saveCaption={saveCaption} onChange={onChange} />
      <ShareKit post={post} caption={caption} onError={setError} />
      </div>
      <FacebookPreview post={post} caption={caption} name={shop.name} />
      </div>
    </>
  );
}

/** The post as buyers will see it in their feed, growing with every word typed. */
function FacebookPreview({ post, caption, name }: { post: Post; caption: string; name: string }) {
  const t = useT();
  const shown = post.images.slice(0, 4);
  const more = post.images.length - shown.length;
  return (
    <section aria-label={t('Preview')} className="card overflow-hidden lg:sticky lg:top-20">
      <div className="flex items-center gap-3 p-5 pb-3">
        <Initial name={name} className="size-11 rounded-full bg-ink text-surface" />
        <div>
          <p className="font-semibold leading-5">{name}</p>
          <p className="flex items-center gap-1 text-sm text-muted">{post.publishedAt || post.scheduledAt ? dateTime((post.publishedAt ?? post.scheduledAt)!) : t('Just now')} <Globe aria-hidden size={13} /></p>
        </div>
      </div>
      <p className="max-h-60 overflow-y-auto whitespace-pre-line break-words px-5 pb-4 text-[15px] leading-6">{caption || <span className="text-muted">{t('Your caption appears here.')}</span>}</p>
      {shown.length > 0 && (
        <div className={`grid gap-0.5 ${shown.length > 1 ? 'grid-cols-2' : ''}`}>
          {shown.map((image, i) => (
            <span key={image.id} className={`relative block overflow-hidden bg-field ${shown.length === 1 ? 'aspect-[4/5]' : shown.length === 3 && i === 0 ? 'col-span-2 aspect-[8/5]' : 'aspect-square'}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
              <img src={image.url} alt="" className="size-full object-cover" />
              {i === 3 && more > 0 && <span className="absolute inset-0 grid place-items-center bg-black/50 text-3xl font-semibold text-white">+{more}</span>}
            </span>
          ))}
        </div>
      )}
      <div aria-hidden className="flex justify-around px-3 py-3.5 text-[15px] text-muted">
        <span className="flex items-center gap-2"><ThumbsUp size={18} strokeWidth={1.7} />{t('Like')}</span>
        <span className="flex items-center gap-2"><MessageCircle size={18} strokeWidth={1.7} />{t('Comment')}</span>
        <span className="flex items-center gap-2"><Forward size={18} strokeWidth={1.7} />{t('Share')}</span>
      </div>
    </section>
  );
}

function DesignForm({ image, name, photos, busy, onSave, onCancel }: { image: PostImage | null; name: string; photos: Image[]; busy: boolean; onSave: (d: PostImageInput) => void; onCancel: () => void }) {
  const t = useT();
  const [d, setD] = useState<PostImageInput>(image?.design ?? { design: 'photo', headline: name.slice(0, 80), points: [], photoId: photos[0]?.id ?? null });
  const points = [0, 1, 2].map((i) => d.points[i] ?? '');
  return (
    <form className="flex flex-col gap-5 rounded-2xl bg-field p-5" onSubmit={(e) => { e.preventDefault(); onSave({ ...d, points: d.design === 'points' ? points.filter((p) => p.trim()) : d.points }); }}>
      <div role="group" aria-label={t('Design')} className="flex flex-wrap gap-1.5">
        {(Object.keys(POST_DESIGNS) as PostDesign[]).map((id) => <button key={id} type="button" aria-pressed={d.design === id} onClick={() => setD({ ...d, design: id })} className={chipClass(d.design === id)}>{t(POST_DESIGNS[id])}</button>)}
      </div>
      <Field label={t('Headline')}><input required className={inputClass} maxLength={80} value={d.headline} onChange={(e) => setD({ ...d, headline: e.target.value })} /></Field>
      {d.design === 'points' && points.map((p, i) => (
        <input key={i} aria-label={t('Point {n}', { n: i + 1 })} placeholder={t('Point {n}', { n: i + 1 })} className={inputClass} maxLength={60} value={p} onChange={(e) => setD({ ...d, points: points.map((x, j) => (j === i ? e.target.value : x)) })} />
      ))}
      {photos.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {photos.map((p, i) => (
            <button key={p.id} type="button" aria-pressed={d.photoId === p.id} aria-label={t('Photo {n}', { n: i + 1 })} onClick={() => setD({ ...d, photoId: p.id })} className={`size-16 overflow-hidden rounded-xl ${d.photoId === p.id ? 'shadow-[0_0_0_2px_var(--color-surface),0_0_0_4px_var(--color-brand)]' : ''}`}>
              {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
              <img src={p.thumbUrl} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="submit" disabled={busy}>{busy ? t('Drawing…') : image ? t('Update picture') : t('Add picture')}</Button>
        <Button kind="secondary" onClick={onCancel}>{t('Cancel')}</Button>
        <p className="text-sm text-muted">{t('Changing words uses no credits.')}</p>
      </div>
    </form>
  );
}

/** Facebook doesn't let any app post to a personal profile, so this makes doing it by hand quick. */
function ShareKit({ post, caption, onError }: { post: Post; caption: string; onError: (e: string) => void }) {
  const t = useT();
  const [copied, setCopied] = useState('');
  const [busy, setBusy] = useState(false);
  const [canShare, setCanShare] = useState(false);
  useEffect(() => setCanShare(typeof navigator.canShare === 'function' && navigator.canShare({ files: [new File([], 'a.jpg', { type: 'image/jpeg' })] })), []);

  async function copy(what: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(what);
      setTimeout(() => setCopied(''), 2500);
    } catch {
      onError("Your browser didn't allow copying. Select the text and copy it by hand.");
    }
  }
  const files = () =>
    Promise.all(post.images.map(async (image, i) => {
      const res = await fetch(image.url);
      if (!res.ok) throw new Error();
      return new File([await res.blob()], `post-${i + 1}.jpg`, { type: 'image/jpeg' });
    }));
  async function withFiles(use: (f: File[]) => void | Promise<void>) {
    setBusy(true);
    try {
      await use(await files());
    } catch (e) {
      // Closing the share sheet is not an error.
      if (!(e instanceof DOMException)) onError("The pictures didn't load. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card title={t('Share it yourself')}>
      <p className="text-[15px] leading-6 text-muted">{t('For your own profile, groups and Stories. Facebook lets only you post there, so save the pictures, copy the caption and paste it.')}</p>
      <div className="flex flex-wrap gap-2">
        {canShare && <Button disabled={busy} onClick={() => copy('caption', caption).then(() => withFiles((f) => navigator.share({ files: f, text: caption })))}>{t('Share')}</Button>}
        <Button kind={canShare ? 'secondary' : 'primary'} disabled={busy} onClick={() => withFiles((all) => all.forEach((f) => downloadBlob(f.name, f)))}>{busy ? t('Getting pictures…') : t('Save pictures')}</Button>
        <Button kind="secondary" onClick={() => copy('caption', caption)}>{copied === 'caption' ? t('Copied') : t('Copy caption')}</Button>
        <Button kind="secondary" onClick={() => copy('link', post.link)}>{copied === 'link' ? t('Copied') : t('Copy order link')}</Button>
      </div>
      <p className="break-all text-sm text-muted">{post.link}</p>
    </Card>
  );
}
