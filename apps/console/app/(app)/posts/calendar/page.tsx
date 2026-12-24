'use client';

import { PLAN_WEEKS, POSTS_A_WEEK, addDays, calendarStart, creditCost, dhakaDay, occasionName, occasions, weekday, type Language } from '@sellora/shared';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AiBox, useAi, useAiJob } from '@/components/ai';
import { Button, Card, Empty, ErrorNote, Field, PageHeader, buttonClass, inputClass } from '@/components/ui';
import { api, errorMessage, type Product, type ShopSettings } from '@/lib/api';
import type { Channels } from '@/lib/channels';
import { useLanguage, useT, clock, hourOfDay } from '@/lib/i18n';
import { POST_STATUS, type Post } from '@/lib/posts';
import { useShop, useShopData } from '@/lib/shop';

type Month = { month: string; best: { hour: number; known: boolean }; posts: Post[] };
const LANGUAGES: [Language, string][] = [['bn', 'Bangla'], ['en', 'English']];

const timeOf = (p: Post) => p.publishedAt ?? (p.status === 'draft' || p.status === 'failed' ? p.plannedAt : p.scheduledAt) ?? p.createdAt;
const move = (month: string, by: number) => {
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m - 1 + by, 1)).toISOString().slice(0, 7);
};

export default function CalendarPage() {
  const t = useT();
  const { language } = useLanguage();
  const { shop } = useShop();
  const ai = useAi();
  const today = dhakaDay(Date.now());
  const [month, setMonth] = useState(today.slice(0, 7));
  const [data, setData] = useState<Month | null>(null);
  const [error, setError] = useState('');
  const { data: channels } = useShopData<Channels>('/channels');

  const asked = useRef(0);
  const load = useCallback(async () => {
    // A slow answer about one month must not replace a newer one.
    const mine = ++asked.current;
    try {
      const next = await api<Month>(`/shops/${shop.id}/posts/calendar?month=${month}`);
      if (mine !== asked.current) return;
      setData(next);
      setError('');
    } catch (e) {
      if (mine === asked.current) setError(errorMessage(e));
    }
  }, [shop.id, month]);
  useEffect(() => void load(), [load]);

  const locale = language === 'bn' ? 'bn-BD' : 'en-GB';
  const say = (day: string, options: Intl.DateTimeFormatOptions) => new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, { timeZone: 'UTC', ...options });
  const first = `${month}-01`;
  const last = addDays(`${move(month, 1)}-01`, -1);
  const days = Array.from({ length: Number(last.slice(8)) }, (_, i) => addDays(first, i));
  const special = occasions(first, last);
  const posts = data?.month === month ? data.posts : [];
  const on = (day: string) => posts.filter((p) => dhakaDay(Date.parse(timeOf(p))) === day).sort((a, b) => timeOf(a).localeCompare(timeOf(b)));

  if (ai && channels && !channels.plan.marketing) {
    return (
      <>
        <PageHeader title={t('Content calendar')} />
        <Empty title={t('A month of posts, planned for you')} text={t('The AI picks the product, the idea and the day, and writes every post. You read them and schedule them all at once. Part of the Pro plan.')}>
          <Link href="/settings/plan" className={buttonClass()}>{t('See plans')}</Link>
        </Empty>
      </>
    );
  }
  return (
    <>
      <Link href="/posts" className="self-start text-sm font-semibold text-brand hover:underline">{t('Back to posts')}</Link>
      <PageHeader title={t('Content calendar')} note={data && (data.best.known ? t('Your buyers order most around {time}, so posts are planned for then.', { time: hourOfDay(data.best.hour) }) : t('Posts are planned for {time}. After 30 orders we use the hour your own buyers order most.', { time: hourOfDay(data.best.hour) }))} />
      <ErrorNote>{error && t(error)}</ErrorNote>
      <ScheduleAll posts={posts} channels={channels} onDone={load} />
      <section aria-label={t('Calendar')} className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-3">
          <h2 className="text-lg font-bold" aria-live="polite">{say(first, { month: 'long', year: 'numeric' })}</h2>
          <div className="flex gap-2">
            <Button kind="secondary" onClick={() => setMonth(move(month, -1))}>{t('Earlier')}</Button>
            <Button kind="secondary" onClick={() => setMonth(move(month, 1))}>{t('Later')}</Button>
          </div>
        </div>
        {/* A grid on a wide screen, a list of the days that matter on a phone. */}
        <ol className="flex flex-col overflow-hidden rounded-2xl border border-line bg-white lg:grid lg:grid-cols-7 lg:gap-px lg:bg-line">
          {Array.from({ length: 7 }, (_, i) => <li key={i} aria-hidden className="hidden bg-paper px-3 py-2 text-sm font-semibold text-slate lg:block">{say(addDays('2027-01-03', i), { weekday: 'short' })}</li>)}
          {Array.from({ length: weekday(first) }, (_, i) => <li key={`before${i}`} aria-hidden className="hidden bg-paper lg:block" />)}
          {days.map((day) => {
            const here = on(day);
            const names = special.filter((o) => o.day === day);
            return (
              <li key={day} aria-label={say(day, { day: 'numeric', month: 'long' })} className={`min-w-0 flex-col gap-2 border-b border-line bg-white p-3 last:border-b-0 lg:flex lg:min-h-28 lg:border-b-0 lg:p-2 ${here.length || names.length || day === today ? 'flex' : 'hidden'}`}>
                <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
                  <span className={day === today ? 'rounded-md bg-brand px-1.5 font-bold text-white' : 'font-semibold text-slate'}><span className="lg:hidden">{say(day, { weekday: 'long', day: 'numeric' })}</span><span className="hidden lg:inline">{say(day, { day: 'numeric' })}</span></span>
                  {names.map((o) => <span key={o.en} className="text-xs font-medium text-brand">{occasionName(o, language)}{o.about && ` (${t('about')})`}</span>)}
                </p>
                {here.map((p) => (
                  <Link key={p.id} href={`/posts/${p.id}`} title={p.idea || p.product?.name} className={`flex items-center gap-2 rounded-lg border p-1.5 hover:border-ink ${p.status === 'draft' ? 'border-dashed border-muted/60' : p.status === 'failed' ? 'border-danger' : 'border-line bg-brand-tint'}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
                    {p.images[0] && <img src={p.images[0].thumbUrl} alt="" className="h-10 w-8 shrink-0 rounded object-cover" />}
                    <span className="min-w-0 text-xs">
                      <span className="line-clamp-2 font-semibold leading-tight lg:line-clamp-1">{p.product?.name ?? p.caption}</span>
                      <span className="block text-muted">{clock(timeOf(p))}<span className="lg:sr-only">, {t(POST_STATUS[p.status].label)}</span></span>
                    </span>
                  </Link>
                ))}
              </li>
            );
          })}
          {Array.from({ length: 6 - weekday(last) }, (_, i) => <li key={`after${i}`} aria-hidden className="hidden bg-paper lg:block" />)}
        </ol>
        <p className="text-sm text-muted">{t('A dashed line means the post is a draft and nobody sees it yet. Eid, Ramadan and Puja dates can move by a day.')}</p>
      </section>
      <Planner
        ai={ai}
        onDone={async () => {
          // On the last day of a month, everything new is in the next one.
          const start = calendarStart(Date.now()).slice(0, 7);
          if (start === month) await load();
          else setMonth(start);
        }}
      />
    </>
  );
}

/** Puts every planned draft of the month on a Page, at its own time. */
function ScheduleAll({ posts, channels, onDone }: { posts: Post[]; channels: Channels | null; onDone: () => Promise<void> }) {
  const t = useT();
  const { shop } = useShop();
  const [channelId, setChannelId] = useState('');
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState('');
  const [error, setError] = useState('');
  const drafts = posts.filter((p) => p.status === 'draft' && p.plannedAt && Date.parse(p.plannedAt) > Date.now() + 5 * 60_000);
  const pages = channels?.pages.filter((p) => !p.problem) ?? [];
  const page = pages.find((p) => p.id === channelId) ?? pages[0];
  if (!drafts.length) return said ? <p role="status" className="text-sm text-slate">{said}</p> : null;

  async function run() {
    if (!page || !window.confirm(t('Schedule {n} posts on {page}? Read them first: they go out by themselves.', { n: drafts.length, page: page.name }))) return;
    setBusy(true);
    setError('');
    try {
      const { scheduled, skipped } = await api<{ scheduled: number; skipped: number }>(`/shops/${shop.id}/posts/schedule`, { method: 'POST', body: JSON.stringify({ channelId: page.id, ids: drafts.map((p) => p.id) }) });
      setSaid(skipped ? t('Scheduled: {n}. Still drafts because they need a look: {skipped}.', { n: scheduled, skipped }) : t('Scheduled: {n}.', { n: scheduled }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      await onDone();
      setBusy(false);
    }
  }
  return (
    <Card title={t('Drafts this month: {n}', { n: drafts.length })}>
      <p className="text-sm text-slate">{t('Open each one and read it. Then schedule them together. Posts with a warning stay drafts.')}</p>
      {said && <p role="status" className="text-sm font-medium">{said}</p>}
      <ErrorNote>{error && t(error)}</ErrorNote>
      {page ? (
        <div className="flex flex-wrap items-center gap-2">
          {pages.length > 1 && <select aria-label={t('Page')} className={`${inputClass} sm:!w-60`} value={page.id} onChange={(e) => setChannelId(e.target.value)}>{pages.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select>}
          <Button disabled={busy} onClick={run}>{busy ? t('Scheduling…') : t('Schedule all on {page}', { page: page.name })}</Button>
        </div>
      ) : channels && <Link href="/settings/channels" className={`${buttonClass('secondary')} self-start`}>{t('Connect a Page')}</Link>}
    </Card>
  );
}

function Planner({ ai, onDone }: { ai: ReturnType<typeof useAi>; onDone: () => Promise<void> }) {
  const t = useT();
  const { data: products } = useShopData<Product[]>('/products');
  const { data: settings } = useShopData<ShopSettings>('/settings');
  const [weeks, setWeeks] = useState<number>(2);
  const [perWeek, setPerWeek] = useState<number>(3);
  const [picked, setPicked] = useState<Language | null>(null);
  const [productIds, setProductIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const state = useAiJob(() => void onDone());
  const onSale = products?.filter((p) => p.status === 'active') ?? [];
  const cost = creditCost({ type: 'calendar', weeks, perWeek });
  const language = picked ?? settings?.language ?? 'bn';
  const choice = <T extends string | number>(label: string, options: [T, string][], value: T, set: (v: T) => void) => (
    <div role="group" aria-label={label} className="flex flex-col gap-1.5">
      <span className="text-sm font-semibold">{label}</span>
      <div className="flex flex-wrap gap-2">{options.map(([v, name]) => <button key={v} type="button" aria-pressed={v === value} onClick={() => set(v)} className={`h-10 rounded-lg border px-3.5 text-sm font-semibold ${v === value ? 'border-ink bg-ink text-white' : 'border-line bg-white text-slate hover:border-ink'}`}>{name}</button>)}</div>
    </div>
  );
  if (products && !onSale.length) return null;
  return (
    <AiBox type="calendar" cost={cost} title="Let AI plan the coming weeks" text="It starts tomorrow, picks the product and the idea for each day, and writes the post with a picture. Everything stays a draft until you schedule it." ai={ai} state={state}>
      <div className="grid gap-4 sm:grid-cols-3">
        {choice(t('How long'), PLAN_WEEKS.map((w) => [w, w === 1 ? t('1 week') : t('{n} weeks', { n: w })]), weeks, setWeeks)}
        {choice(t('Posts a week'), POSTS_A_WEEK.map((n) => [n, String(n)]), perWeek, setPerWeek)}
        {choice(t('Language'), LANGUAGES.map(([l, name]) => [l, t(name)]), language, setPicked)}
      </div>
      <details className="rounded-xl border border-line bg-white p-4 text-sm">
        <summary className="cursor-pointer font-semibold">{productIds.length ? t('Products chosen: {n}', { n: productIds.length }) : t('Products: the AI chooses, best sellers first')}</summary>
        <div className="mt-3 grid max-h-64 gap-2 overflow-y-auto sm:grid-cols-2">
          {onSale.map((p) => (
            <label key={p.id} className="flex items-center gap-2.5">
              <input type="checkbox" className="size-4 accent-brand" checked={productIds.includes(p.id)} disabled={productIds.length >= 20 && !productIds.includes(p.id)} onChange={(e) => setProductIds(e.target.checked ? [...productIds, p.id] : productIds.filter((x) => x !== p.id))} />
              <span className="truncate">{p.name}</span>
            </label>
          ))}
        </div>
      </details>
      <Field label={t('Anything to mention?')} hint={t('Optional. For example: free delivery until Eid, new colours in January.')}>
        <input className={inputClass} maxLength={500} value={notes} onChange={(e) => setNotes(e.target.value)} />
      </Field>
      <Button className="self-start" disabled={!products} onClick={() => state.start({ type: 'calendar', weeks, perWeek, productIds, language, notes })}>{t('Plan the posts')}</Button>
    </AiBox>
  );
}
