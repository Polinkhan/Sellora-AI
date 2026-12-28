'use client';

import { CREDIT_COSTS, type AiJobType, type AiStep, type PageSpec, type PolicyProblem, type Section, type StartAiJobInput } from '@sellora/shared';
import { Sparkles } from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage, type Image, type Images } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';
import { ErrorNote } from './ui';

export type AiOverview = {
  /** In this plan and switched on. */
  on: boolean;
  inPlan: boolean;
  /** Made-up answers, on a developer's computer. */
  sample: boolean;
  balance: number;
  grants: { kind: string; amount: number; remaining: number; expiresAt: string | null }[];
  history: { delta: number; reason: string; createdAt: string }[];
};

export type AiJob = {
  id: string;
  type: AiJobType;
  status: 'queued' | 'running' | 'done' | 'failed';
  step: AiStep;
  error: string | null;
  images: Images;
  result: { spec?: PageSpec; section?: Section; text?: string; image?: Image; postId?: string; planned?: number; warnings: PolicyProblem[] } | null;
};

type WithoutId<T> = T extends unknown ? Omit<T, 'requestId'> : never;

export const STEP_NAMES: Record<AiStep, string> = {
  waiting: 'Getting ready',
  reading: 'Looking at your product',
  writing: 'Writing',
  drawing: 'Making the pictures',
  checking: 'Checking every word',
};
const STEPS: Record<AiJobType, AiStep[]> = {
  page: ['reading', 'writing', 'checking'],
  section: ['reading', 'writing'],
  posts: ['reading', 'writing', 'drawing', 'checking'],
  calendar: ['reading', 'writing', 'drawing'],
  rewrite: ['reading', 'writing'],
  cutout: ['drawing'],
  scene: ['drawing'],
};

const wait = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Starts AI work and follows it to the end. Asking again every second or two survives a weak connection. */
export function useAiJob(onDone: (job: AiJob) => void) {
  const { shop, refresh } = useShop();
  const [job, setJob] = useState<AiJob | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const follow = useCallback(
    async (id: string) => {
      setBusy(true);
      setError('');
      try {
        for (let missed = 0; alive.current; ) {
          let next: AiJob | null = null;
          try {
            next = await api<AiJob>(`/shops/${shop.id}/ai/jobs/${id}`);
            missed = 0;
          } catch (e) {
            // The work goes on without us, so a lost connection only matters when it lasts.
            if (e instanceof ApiError || ++missed > 20) throw e;
          }
          if (!alive.current) return;
          if (next) setJob(next);
          if (next?.status === 'failed') throw new ApiError(0, next.error ?? 'Something went wrong. Try again.');
          if (next?.status === 'done') {
            done.current(next);
            return;
          }
          await wait(1500);
        }
      } catch (e) {
        if (alive.current) setError(errorMessage(e));
      } finally {
        if (alive.current) {
          setBusy(false);
          setJob(null);
          void refresh();
        }
      }
    },
    [shop.id, refresh],
  );

  const start = useCallback(
    async (input: WithoutId<StartAiJobInput>) => {
      setBusy(true);
      setError('');
      try {
        const { id } = await api<AiJob>(`/shops/${shop.id}/ai/jobs`, { method: 'POST', body: JSON.stringify({ ...input, requestId: crypto.randomUUID() }) });
        await follow(id);
      } catch (e) {
        setError(errorMessage(e));
        setBusy(false);
      }
    },
    [shop.id, follow],
  );

  return { start, follow, job, busy, error };
}

export function useAi() {
  return useShopData<AiOverview>('/ai').data;
}

/** Which step the work is at. */
export function AiProgress({ type, job }: { type: AiJobType; job: AiJob | null }) {
  const t = useT();
  const at = STEPS[type].indexOf(job?.step ?? 'waiting');
  return (
    <div role="status" className="flex flex-col gap-4 p-5">
      <ol className="flex flex-col gap-3 text-[15px]">
        {STEPS[type].map((step, i) => (
          <li key={step} className={`flex items-center gap-3 ${i === Math.max(at, 0) ? 'font-medium' : 'text-muted'}`}>
            <span aria-hidden className={`size-2.5 rounded-full ${i < at ? 'bg-brand' : i === Math.max(at, 0) ? 'animate-pulse bg-brand motion-reduce:animate-none' : 'bg-line'}`} />
            {t(STEP_NAMES[step])}
          </li>
        ))}
      </ol>
      {type === 'page' && <p className="text-sm text-muted">{t('You can leave this page. The work goes on, and the result waits here.')}</p>}
      {type === 'calendar' && <p className="text-sm text-muted">{t('This takes a few minutes. You can leave this page. The posts appear here when they are ready.')}</p>}
      {type === 'posts' && <p className="text-sm text-muted">{t('You can leave this page. The post appears under Posts when it is ready.')}</p>}
    </div>
  );
}

/** What it costs, or why it can't be used. Renders nothing until that is known. */
export function AiCost({ type, ai, cost = CREDIT_COSTS[type] }: { type: AiJobType; ai: AiOverview | null; cost?: number }) {
  const t = useT();
  const { shop } = useShop();
  if (!ai) return null;
  if (!ai.inPlan) return <p className="text-[15px] leading-6 text-muted">{t('AI is part of the Starter plan and larger ones.')} <Link href="/settings/plan" className="text-brand hover:underline">{t('See plans')}</Link></p>;
  if (!ai.on) return <p className="text-[15px] leading-6 text-muted">{t("The AI isn't switched on yet.")}</p>;
  return (
    <p className="text-sm text-muted">
      {t('Uses {cost} of your {n} AI credits.', { cost, n: shop.credits })}
      {shop.credits < cost && <> <Link href="/settings/credits" className="text-brand hover:underline">{t('Get more credits')}</Link></>}
    </p>
  );
}

/** Things the checks found. The seller decides. */
export function Warnings({ items }: { items: PolicyProblem[] }) {
  const t = useT();
  if (!items.length) return null;
  return (
    <div role="status" className="rounded-2xl bg-warn-tint p-5 text-[15px]">
      <p className="font-semibold">{t('Check these before you publish')}</p>
      <ul className="mt-2 flex flex-col gap-2">
        {items.map((w) => (
          <li key={w.quote + w.why}><span className="font-medium">“{w.quote}”</span> <span className="text-slate">{t(w.why)}</span></li>
        ))}
      </ul>
    </div>
  );
}

/** A box for asking the AI, with its cost, progress and errors in one place. */
export function AiBox({ type, title, text, ai, state, cost, children }: { type: AiJobType; cost?: number; title: string; text: string; ai: AiOverview | null; state: Pick<ReturnType<typeof useAiJob>, 'busy' | 'job' | 'error'>; children: ReactNode }) {
  const t = useT();
  return (
    <section className="flex flex-col gap-5 rounded-[20px] bg-brand-tint p-5 sm:p-7">
      <div>
        <h2 className="flex items-center gap-2 text-[21px] font-semibold tracking-[-0.02em]"><Sparkles aria-hidden size={20} className="text-brand" />{t(title)}</h2>
        <p className="mt-1 text-[15px] leading-6 text-slate">{t(text)}</p>
      </div>
      {state.busy ? <div className="rounded-2xl bg-surface"><AiProgress type={type} job={state.job} /></div> : ai?.on !== false && children}
      <ErrorNote>{state.error && t(state.error)}</ErrorNote>
      {!state.busy && <AiCost type={type} ai={ai} cost={cost} />}
    </section>
  );
}
