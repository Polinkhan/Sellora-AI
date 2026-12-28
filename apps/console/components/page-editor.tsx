'use client';

import { ArrowDown, ArrowLeft, ArrowUp } from 'lucide-react';
import {
  CORNERS,
  CREDIT_COSTS,
  DEFAULT_THEME,
  FONTS,
  MAX_SECTIONS,
  PALETTES,
  SECTIONS_FOR,
  TEMPLATES,
  canRewriteSection,
  isSectionEmpty,
  pageFromTemplate,
  publishProblem,
  sectionSchema,
  type CornerId,
  type FontId,
  type Language,
  type PageSpec,
  type PaletteId,
  type PolicyProblem,
  type Section,
  type SectionType,
  type TemplateId,
  type Theme,
} from '@sellora/shared';
import Link from 'next/link';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { api, errorMessage, storefrontUrl, type EditorPage, type Image, type Images, type PageVersion } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { AiBox, AiProgress, Warnings, useAi, useAiJob } from './ai';
import { Photos, SECTION_NAMES, SectionFields, VARIANT_NAMES } from './section-fields';
import { Button, ErrorNote, Field, buttonClass, dateTime, inputClass, chipClass, Switch, segmentClass } from './ui';

type Tab = 'sections' | 'template' | 'look' | 'link' | 'history';
type Saving = 'idle' | 'waiting' | 'saving' | 'failed';
const TABS: [Tab, string][] = [['sections', 'Sections'], ['template', 'Templates'], ['look', 'Look'], ['link', 'Link'], ['history', 'History']];

/** The layouts each section offers, read from the schema so the two can't drift apart. */
const VARIANTS = Object.fromEntries(
  sectionSchema.options.map((o) => [o.shape.type.value, o.shape.variant.options as string[]]),
) as Record<SectionType, string[]>;

export function PageEditor({ pageKey, initial }: { pageKey: string; initial: EditorPage }) {
  const { shop } = useShop();
  const base = `/shops/${shop.id}/pages/${pageKey}`;
  const { kind, preview } = initial;
  const language = (preview.shop as { language: Language }).language;

  const [spec, setSpec] = useState(initial.spec);
  /** The page as it is now. A photo that finishes uploading must not bring back the page from when it started. */
  const latest = useRef(spec);
  const [images, setImages] = useState<Images>(initial.images);
  const [past, setPast] = useState<PageSpec[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(initial.publishedAt || initial.hasDraft ? 'sections' : 'template');
  const [showPreview, setShowPreview] = useState(false);
  const [phone, setPhone] = useState(true);
  const [saving, setSaving] = useState<Saving>('idle');
  const [changed, setChanged] = useState(initial.hasDraft);
  const [publishedAt, setPublishedAt] = useState(initial.publishedAt);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const lastEdit = useRef({ what: '', at: 0 });
  /** Edits not yet stored as a draft. */
  const pending = useRef<PageSpec | null>(null);
  /** Saves run one after another, so an older draft can't land on top of a newer one. */
  const queue = useRef<Promise<unknown>>(Promise.resolve());

  const saveNow = useCallback(() => {
    queue.current = queue.current.then(async () => {
      const next = pending.current;
      if (!next) return;
      pending.current = null;
      setSaving('saving');
      try {
        await api(`${base}/draft`, { method: 'PUT', body: JSON.stringify({ spec: next }) });
        setSaving(pending.current ? 'waiting' : 'idle');
      } catch (e) {
        pending.current ??= next;
        setSaving('failed');
        setError(errorMessage(e));
      }
    });
    return queue.current;
  }, [base]);

  /** Every change goes through here. Typing in one field counts as one step for Undo. */
  function change(next: PageSpec, what = '') {
    const now = Date.now();
    const sameStep = what !== '' && lastEdit.current.what === what && now - lastEdit.current.at < 2000;
    lastEdit.current = { what, at: now };
    const before = latest.current;
    if (!sameStep) setPast((p) => [...p.slice(-49), before]);
    apply(next);
  }

  function apply(next: PageSpec) {
    latest.current = next;
    setSpec(next);
    pending.current = next;
    setSaving('waiting');
    setChanged(true);
    setNotice('');
    setError('');
  }

  function undo() {
    const previous = past.at(-1);
    if (!previous) return;
    setPast(past.slice(0, -1));
    lastEdit.current = { what: '', at: 0 };
    apply(previous);
  }

  useEffect(() => {
    if (!pending.current) return;
    const timer = setTimeout(() => void saveNow(), 800);
    return () => clearTimeout(timer);
  }, [spec, saveNow]);

  // Leaving with the last edit unsaved: ask on closing the tab, save on moving within the console.
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => pending.current && e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
      void saveNow();
    };
  }, [saveNow]);

  const setSections = (sections: Section[], what?: string) => change({ ...latest.current, sections }, what);
  const patch = (id: string, values: Partial<Section>, what?: string) =>
    setSections(latest.current.sections.map((s) => (s.id === id ? ({ ...s, ...values } as Section) : s)), what);
  const patchProps = (id: string, values: Record<string, unknown>) => {
    const section = latest.current.sections.find((s) => s.id === id);
    if (section) patch(id, { props: { ...section.props, ...values } } as Partial<Section>, id);
  };

  function move(index: number, by: number) {
    const sections = [...spec.sections];
    const [section] = sections.splice(index, 1);
    sections.splice(index + by, 0, section!);
    setSections(sections);
  }

  function add(type: SectionType) {
    const section = sectionSchema.parse({ id: crypto.randomUUID(), type, variant: VARIANTS[type][0], props: {} });
    // New sections go above the order form, which works best last.
    const last = spec.sections.at(-1);
    const at = last?.type === 'order' ? spec.sections.length - 1 : spec.sections.length;
    setSections([...spec.sections.slice(0, at), section, ...spec.sections.slice(at)]);
    setOpen(section.id);
  }

  const t = useT();
  const ai = useAi();
  const [wish, setWish] = useState('');
  const [warnings, setWarnings] = useState<PolicyProblem[]>([]);
  /** The AI's page goes on top of the seller's as one step, so Undo brings theirs back. */
  const pageJob = useAiJob((job) => {
    if (!job.result?.spec) return;
    setImages((all) => ({ ...all, ...job.images }));
    change(job.result.spec);
    setWarnings(job.result.warnings);
    setOpen(null);
    setTab('sections');
    setNotice(t('Your new page is ready. Read it through, change what you like, then publish. Undo brings the old page back.'));
    void api(`/shops/${shop.id}/ai/jobs/${job.id}/used`, { method: 'POST' }).catch(() => undefined);
  });
  const sectionJob = useAiJob(({ result }) => {
    if (!result?.section) return;
    const made = result.section;
    setSections(latest.current.sections.map((s) => (s.id === made.id ? made : s)));
    setWarnings(result.warnings);
  });
  const { follow } = pageJob;
  useEffect(() => {
    // A page the AI was still writing when the seller left.
    if (initial.aiJobId) {
      setTab('template');
      void follow(initial.aiJobId);
    }
  }, [initial.aiJobId, follow]);

  async function run(action: () => Promise<void>) {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await action();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }

  const publish = () => {
    const problem = publishProblem(kind, spec);
    if (problem) return setError(problem);
    // Publishing sends the page itself, so an unsaved edit isn't needed as a draft any more.
    const unsaved = pending.current;
    pending.current = null;
    void run(async () => {
      await queue.current;
      let res: { publishedAt: string };
      try {
        res = await api(`${base}/publish`, { method: 'POST', body: JSON.stringify({ spec }) });
      } catch (e) {
        // It isn't live, so the edit is needed as a draft after all.
        pending.current ??= unsaved;
        if (pending.current) await saveNow();
        throw e;
      }
      setPublishedAt(res.publishedAt);
      // What the seller changed meanwhile is a draft again.
      if (latest.current === spec) {
        setChanged(false);
        setSaving('idle');
      }
      setNotice('Published. Buyers see this page now.');
    });
  };

  const standard = () =>
    run(async () => {
      pending.current = null;
      await queue.current;
      const page = await api<EditorPage>(base, { method: 'DELETE' });
      const before = latest.current;
      setPast((p) => [...p, before]);
      latest.current = page.spec;
      setSpec(page.spec);
      setPublishedAt(null);
      setChanged(false);
      setSaving('idle');
      setNotice('Buyers see the standard page again.');
    });

  const restore = (id: string) =>
    run(async () => {
      const version = await api<{ spec: PageSpec; images: Images }>(`${base}/versions/${id}`);
      setImages((i) => ({ ...i, ...version.images }));
      change(version.spec);
      setNotice('This is the earlier version. Publish to make it live.');
    });

  const status =
    saving === 'failed' ? 'Not saved' : saving !== 'idle' ? 'Saving…' : changed ? 'Draft saved' : publishedAt ? 'Live' : 'Standard page';
  const photos = preview.product?.images.length ?? 0;

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex flex-wrap items-center gap-x-3 gap-y-2 border-b border-line bg-surface px-3 py-2.5 sm:px-4">
        <Link href="/design" aria-label={t('Back')} className="grid size-10 place-items-center rounded-full text-slate transition-colors hover:bg-field hover:text-ink"><ArrowLeft aria-hidden size={20} /></Link>
        <h1 className="min-w-0 truncate text-[17px] font-semibold tracking-[-0.015em]">{preview.product?.name ?? t('Home page')}</h1>
        <span role="status" className={`text-[15px] ${saving === 'failed' ? 'font-semibold text-danger' : 'text-muted'}`}>{t(status)}</span>
        {saving === 'failed' && <button type="button" onClick={() => void saveNow()} className="text-[15px] text-brand">{t('Try again')}</button>}
        <div className="ml-auto flex items-center gap-2">
          <Button kind="secondary" className="lg:hidden" onClick={() => setShowPreview(!showPreview)}>{showPreview ? t('Edit') : t('Preview')}</Button>
          <Button kind="secondary" disabled={!past.length || busy} onClick={undo}>{t('Undo')}</Button>
          <Button disabled={busy || (!changed && !!publishedAt)} onClick={publish}>{busy ? t('Please wait…') : t('Publish')}</Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[400px_1fr]">
        <div className={`min-h-0 flex-col border-r border-line bg-surface ${showPreview ? 'hidden lg:flex' : 'flex'}`}>
          <div role="tablist" className="mx-4 mt-4 flex rounded-full bg-field p-1">
            {TABS.map(([id, label]) => (
              <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)} className={`${segmentClass(tab === id)} flex-1 !px-1`}>
                {t(label)}
              </button>
            ))}
          </div>
          <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
            <ErrorNote>{error}</ErrorNote>
            {notice && <p role="status" className="rounded-2xl bg-brand-tint px-5 py-3.5 text-[15px] text-brand">{t(notice)}</p>}
            {tab === 'sections' && (
              <>
                <Warnings items={warnings} />
                <ol className="flex flex-col gap-2">
                  {spec.sections.map((s, i) => (
                    <li key={s.id} className={`rounded-2xl transition-colors ${open === s.id ? 'bg-surface shadow-[inset_0_0_0_2px_var(--color-brand)]' : 'bg-field hover:bg-field-strong'}`}>
                      <div className="flex items-center">
                        <button type="button" aria-expanded={open === s.id} onClick={() => setOpen(open === s.id ? null : s.id)} className="min-w-0 flex-1 px-4 py-3 text-left">
                          <span className={`block text-[15px] font-medium ${s.hidden ? 'text-muted' : ''}`}>{t(SECTION_NAMES[s.type])}</span>
                          <span className="block truncate text-sm text-muted">
                            {s.hidden ? t('Hidden') : isSectionEmpty(s, photos) ? t('Not shown until you fill it in') : ('heading' in s.props && s.props.heading) || t(VARIANT_NAMES[s.variant] ?? s.variant)}
                          </span>
                        </button>
                        <IconButton label={t('Move {name} up', { name: t(SECTION_NAMES[s.type]) })} disabled={i === 0} onClick={() => move(i, -1)}><ArrowUp aria-hidden size={17} /></IconButton>
                        <IconButton label={t('Move {name} down', { name: t(SECTION_NAMES[s.type]) })} disabled={i === spec.sections.length - 1} onClick={() => move(i, 1)}><ArrowDown aria-hidden size={17} /></IconButton>
                      </div>
                      {open === s.id && (
                        <div className="flex flex-col gap-4 border-t border-line p-4">
                          {VARIANTS[s.type].length > 1 && (
                            <Choice label={t('Layout')} options={VARIANTS[s.type].map((v) => [v, t(VARIANT_NAMES[v] ?? v)])} value={s.variant} onChange={(variant) => patch(s.id, { variant } as Partial<Section>)} />
                          )}
                          <SectionFields
                            section={s}
                            images={images}
                            onImage={(image: Image) => setImages((all) => ({ ...all, [image.id]: image }))}
                            onChange={(values) => patchProps(s.id, values)}
                          />
                          {ai?.on && canRewriteSection(s.type) &&
                            (sectionJob.busy ? (
                              <AiProgress type="section" job={sectionJob.job} />
                            ) : (
                              <button type="button" onClick={() => sectionJob.start({ type: 'section', key: pageKey, section: s, language, notes: '' })} className="self-start text-[15px] text-brand hover:underline">
                                {t('Rewrite with AI ({n} credits)', { n: CREDIT_COSTS.section })}
                              </button>
                            ))}
                          <ErrorNote>{sectionJob.error && t(sectionJob.error)}</ErrorNote>
                          <div className="flex gap-4 border-t border-line pt-3.5 text-[15px]">
                            <button type="button" className="text-slate hover:text-ink" onClick={() => patch(s.id, { hidden: !s.hidden })}>{s.hidden ? t('Show') : t('Hide')}</button>
                            {spec.sections.length < MAX_SECTIONS && s.type !== 'buy' && s.type !== 'order' && (
                              <button type="button" className="text-slate hover:text-ink" onClick={() => setSections([...spec.sections.slice(0, i + 1), { ...s, id: crypto.randomUUID() }, ...spec.sections.slice(i + 1)])}>{t('Duplicate')}</button>
                            )}
                            <button type="button" className="ml-auto text-danger hover:underline" onClick={() => setSections(spec.sections.filter((x) => x.id !== s.id))}>{t('Delete')}</button>
                          </div>
                        </div>
                      )}
                    </li>
                  ))}
                </ol>
                {spec.sections.length < MAX_SECTIONS && (
                  <select aria-label={t('Add a section')} className={inputClass} value="" onChange={(e) => e.target.value && add(e.target.value as SectionType)}>
                    <option value="">{t('Add a section…')}</option>
                    {SECTIONS_FOR[kind].map((type) => <option key={type} value={type}>{t(SECTION_NAMES[type])}</option>)}
                  </select>
                )}
              </>
            )}

            {tab === 'template' && (
              <>
                <AiBox type="page" title="Let AI write this page" text="It reads your product and photos, then writes and lays out the whole page." ai={ai} state={pageJob}>
                  <input aria-label={t('Anything to mention?')} placeholder={t('Anything to mention? For example: Eid offer')} maxLength={500} className={inputClass} value={wish} onChange={(e) => setWish(e.target.value)} />
                  <Button className="self-start" onClick={() => pageJob.start({ type: 'page', key: pageKey, language, notes: wish })}>{t('Write the page')}</Button>
                </AiBox>
                <h2 className="mt-3 text-[17px] font-semibold tracking-[-0.015em]">{t('Or start from a template')}</h2>
                <p className="text-[15px] leading-6 text-muted">{t('A template replaces the sections on this page. Undo brings your page back, and buyers see nothing until you publish.')}</p>
                {(Object.keys(TEMPLATES) as TemplateId[]).map((id) => (
                  <button key={id} type="button" onClick={() => { change({ ...pageFromTemplate(id, kind, language), seo: spec.seo }); setOpen(null); }} className="flex items-start gap-4 rounded-2xl bg-field p-4 text-left transition-colors hover:bg-field-strong">
                    <Sketch template={id} kind={kind} language={language} />
                    <span>
                      <span className="block text-[15px] font-medium">{t(TEMPLATES[id].name)}</span>
                      <span className="mt-0.5 block text-sm text-muted">{t(TEMPLATES[id].description)}</span>
                    </span>
                  </button>
                ))}
              </>
            )}

            {tab === 'look' && <Look spec={spec} own={kind === 'product'} shopTheme={(preview.shop as { theme: Theme }).theme} onChange={(theme) => change({ ...spec, theme })} />}

            {tab === 'link' && (
              <LinkSettings
                spec={spec}
                images={images}
                name={preview.product?.name ?? shop.name}
                onImage={(image) => setImages((all) => ({ ...all, [image.id]: image }))}
                onChange={(values, what) => change({ ...latest.current, seo: { ...(latest.current.seo ?? NO_SEO), ...values } }, what)}
              />
            )}

            {tab === 'history' && <History base={base} publishedAt={publishedAt} busy={busy} onRestore={restore} onStandard={standard} />}
          </div>
        </div>

        <div className={`min-h-0 flex-col items-center gap-3 bg-paper p-3 lg:p-5 ${showPreview ? 'flex' : 'hidden lg:flex'}`}>
          <div className="hidden items-center gap-4 lg:flex">
            <Choice options={[['phone', t('Phone')], ['computer', t('Computer')]]} value={phone ? 'phone' : 'computer'} onChange={(v) => setPhone(v === 'phone')} />
            {publishedAt && <a href={shop.url} target="_blank" rel="noreferrer" className="text-[15px] text-brand hover:underline">{t('Open my shop')}</a>}
          </div>
          <PreviewFrame spec={spec} images={images} data={preview} focus={open} phone={phone} src={`${storefrontUrl(shop.subdomain)}/preview`} />
        </div>
      </div>
    </div>
  );
}

function IconButton({ label, children, ...props }: { label: string; disabled: boolean; onClick: () => void; children: ReactNode }) {
  return <button type="button" aria-label={label} {...props} className="flex size-11 items-center justify-center text-slate hover:text-ink disabled:text-line">{children}</button>;
}

function Choice({ label, options, value, onChange }: { label?: string; options: [string, string][]; value: string; onChange: (v: string) => void }) {
  return (
    <div role="group" aria-label={label ?? options.map((o) => o[1]).join(' / ')} className="flex flex-col gap-1.5">
      {label && <p className="text-[15px] font-medium">{label}</p>}
      <div className="flex flex-wrap gap-1.5">
        {options.map(([id, name]) => (
          <button key={id} type="button" aria-pressed={value === id} onClick={() => onChange(id)} className={chipClass(value === id)}>{name}</button>
        ))}
      </div>
    </div>
  );
}

function Look({ spec, own, shopTheme, onChange }: { spec: PageSpec; own: boolean; shopTheme: Theme; onChange: (t: Theme | null) => void }) {
  const t = useT();
  const theme = spec.theme ?? shopTheme ?? DEFAULT_THEME;
  const set = (values: Partial<Theme>) => onChange({ ...theme, ...values });
  return (
    <div className="flex flex-col gap-5">
      {own && (
        <label className="flex cursor-pointer items-center justify-between gap-4 text-[15px] font-medium">
          {t('Same look as the home page')}
          <Switch checked={spec.theme === null} onChange={(e) => onChange(e.target.checked ? null : theme)} />
        </label>
      )}
      {(!own || spec.theme) && (
        <>
          <div role="group" aria-label={t('Colour')} className="flex flex-col gap-1.5">
            <p className="text-[15px] font-medium">{t('Colour')}</p>
            <div className="grid grid-cols-2 gap-2">
              {(Object.keys(PALETTES) as PaletteId[]).map((id) => (
                <button key={id} type="button" aria-pressed={theme.palette === id} onClick={() => set({ palette: id })} className={`flex h-12 items-center gap-3 rounded-2xl px-3.5 text-[15px] transition-colors ${theme.palette === id ? 'bg-surface shadow-[inset_0_0_0_2px_var(--color-brand)]' : 'bg-field hover:bg-field-strong'}`}>
                  <span aria-hidden className="size-6 rounded-full" style={{ background: PALETTES[id].accent }} />
                  {t(PALETTES[id].name)}
                </button>
              ))}
            </div>
          </div>
          <Choice label={t('Font')} options={Object.entries(FONTS).map(([id, name]) => [id, t(name)])} value={theme.font} onChange={(font) => set({ font: font as FontId })} />
          <Choice label={t('Corners')} options={Object.entries(CORNERS).map(([id, c]) => [id, t(c.name)])} value={theme.corners} onChange={(corners) => set({ corners: corners as CornerId })} />
        </>
      )}
      {!own && <p className="text-sm text-muted">{t('Product pages use this look too, unless you give one its own.')}</p>}
    </div>
  );
}

type Seo = NonNullable<PageSpec['seo']>;
const NO_SEO: Seo = { title: '', description: '', imageId: null };

/** How the page looks on Google and when its link is shared. */
function LinkSettings({ spec, images, name, onImage, onChange }: { spec: PageSpec; images: Images; name: string; onImage: (i: Image) => void; onChange: (values: Partial<Seo>, what?: string) => void }) {
  const t = useT();
  const seo = spec.seo ?? NO_SEO;
  return (
    <div className="flex flex-col gap-4">
      <p className="text-[15px] leading-6 text-muted">{t('This is what people see on Google, Facebook and WhatsApp when someone shares this page.')}</p>
      <Field label={t('Title')} hint={t('Leave empty to use the name and price.')}><input className={inputClass} maxLength={70} placeholder={name} value={seo.title} onChange={(e) => onChange({ title: e.target.value }, 'seo-title')} /></Field>
      <Field label={t('Description')} hint={t('One or two sentences.')}><textarea rows={3} maxLength={200} className={`${inputClass} h-auto py-2.5`} value={seo.description} onChange={(e) => onChange({ description: e.target.value }, 'seo-text')} /></Field>
      <Photos label={t('Photo')} hint={t('Without one, a product photo is used. Wide photos work best.')} max={1} ids={seo.imageId ? [seo.imageId] : []} images={images} onImage={onImage} onChange={(ids) => onChange({ imageId: ids[0] ?? null })} />
    </div>
  );
}

function History({ base, publishedAt, busy, onRestore, onStandard }: { base: string; publishedAt: string | null; busy: boolean; onRestore: (id: string) => void; onStandard: () => void }) {
  const t = useT();
  const [versions, setVersions] = useState<PageVersion[] | null>(null);
  const [error, setError] = useState('');
  const [asking, setAsking] = useState(false);
  useEffect(() => {
    api<PageVersion[]>(`${base}/versions`).then(setVersions).catch((e) => setError(errorMessage(e)));
  }, [base, publishedAt]);

  if (error) return <ErrorNote>{error}</ErrorNote>;
  if (!versions) return <p className="text-[15px] leading-6 text-muted">{t('Loading history…')}</p>;
  return (
    <>
      {!versions.length && <p className="text-[15px] leading-6 text-muted">{t('Each time you publish, the page is kept here so you can go back to it.')}</p>}
      <ul className="divide-y divide-line">
        {versions.map((v) => (
          <li key={v.id} className="flex min-h-12 items-center justify-between gap-3 text-[15px]">
            <span>{dateTime(v.createdAt)}</span>
            {v.live ? <span className="text-brand">{t('Live now')}</span> : <button type="button" disabled={busy} onClick={() => onRestore(v.id)} className="text-slate hover:text-ink">{t('Open this version')}</button>}
          </li>
        ))}
      </ul>
      {publishedAt &&
        (asking ? (
          <div className="flex flex-col gap-2 rounded-2xl bg-field p-4">
            <p className="text-sm">{t('Take your design off the shop and show the standard page? It stays in this history.')}</p>
            <div className="flex gap-2">
              <Button kind="danger" disabled={busy} onClick={() => { setAsking(false); onStandard(); }}>{t('Use standard page')}</Button>
              <Button kind="secondary" onClick={() => setAsking(false)}>{t('Keep my design')}</Button>
            </div>
          </div>
        ) : (
          <button type="button" className={`${buttonClass('secondary')} self-start`} onClick={() => setAsking(true)}>{t('Go back to the standard page')}</button>
        ))}
    </>
  );
}

/** A small drawing of the template's own sections, so the picture always matches the page. */
function Sketch({ template, kind, language }: { template: TemplateId; kind: EditorPage['kind']; language: Language }) {
  const { accent, tint } = PALETTES[TEMPLATES[template].theme.palette];
  return (
    <span aria-hidden className="flex w-16 shrink-0 flex-col gap-1 rounded-lg bg-white p-1.5">
      {pageFromTemplate(template, kind, language).sections.map((s) => {
        if (s.type === 'hero') return <span key={s.id} className="h-7 rounded-sm" style={{ background: accent }} />;
        if (s.type === 'products' || s.type === 'gallery' || s.type === 'benefits') {
          const n = s.variant === 'large' ? 2 : 3;
          return <span key={s.id} className="flex gap-0.5">{Array.from({ length: n }, (_, i) => <span key={i} className={`flex-1 rounded-sm ${s.type === 'benefits' ? 'h-2' : 'h-4'}`} style={{ background: s.type === 'benefits' ? '#e5e8ec' : tint, border: s.type === 'benefits' ? undefined : `1px solid ${accent}33` }} />)}</span>;
        }
        if (s.type === 'buy') return <span key={s.id} className="flex gap-0.5"><span className="h-8 flex-1 rounded-sm" style={{ background: tint, border: `1px solid ${accent}33` }} /><span className="flex h-8 flex-1 flex-col justify-end"><span className="h-2 rounded-sm" style={{ background: accent }} /></span></span>;
        if (s.type === 'order') return <span key={s.id} className="h-3 rounded-sm" style={{ background: accent }} />;
        return <span key={s.id} className="h-1.5 rounded-sm bg-line" />;
      })}
    </span>
  );
}

type FrameProps = { spec: PageSpec; images: Images; data: EditorPage['preview']; focus: string | null; phone: boolean; src: string };

/** Shows the real storefront page and sends it the draft as the seller types. */
function PreviewFrame({ spec, images, data, focus, phone, src }: FrameProps) {
  const t = useT();
  const frame = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(0);
  const origin = new URL(src).origin;

  useEffect(() => {
    const receive = (e: MessageEvent) => {
      if (e.origin === origin && e.source === frame.current?.contentWindow && e.data?.type === 'sellora:preview-ready') setReady((n) => n + 1);
    };
    window.addEventListener('message', receive);
    return () => window.removeEventListener('message', receive);
  }, [origin]);

  useEffect(() => {
    if (!ready) return;
    frame.current?.contentWindow?.postMessage({ type: 'sellora:preview', spec, focus, data: { ...data, images } }, origin);
  }, [ready, spec, images, data, focus, origin]);

  return <iframe ref={frame} src={src} title={t('Page preview')} className={`min-h-0 w-full flex-1 bg-white ${phone ? 'float max-w-[400px] rounded-[36px]' : 'rounded-[20px]'}`} />;
}
