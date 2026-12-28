'use client';

import { cleanCode, takaToPaisa, toAsciiDigits, type DiscountKind } from '@sellora/shared';
import { Copy, Plus, TicketPercent, Trash2 } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Sheet } from '@/components/sheet';
import { toast } from '@/components/toast';
import { Button, Card, Empty, ErrorNote, Field, PageHeader, Segments, Skeleton, Switch, TakaInput, inputClass } from '@/components/ui';
import { api, errorMessage, fieldErrors, type Discount } from '@/lib/api';
import { formatNumber, formatTaka, longDay, useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

export default function DiscountsPage() {
  const t = useT();
  const { shop } = useShop();
  const { data, setData, error } = useShopData<Discount[]>('/discounts');
  const [adding, setAdding] = useState(false);
  const [problem, setProblem] = useState('');
  /** Deleting can't be undone, so it asks once more. */
  const [asking, setAsking] = useState('');

  async function change(run: () => Promise<unknown>, next: Discount[]) {
    setProblem('');
    const before = data;
    setData(next);
    try {
      await run();
    } catch (e) {
      setData(before);
      setProblem(errorMessage(e));
    }
  }
  const add = <Button onClick={() => setAdding(true)}><Plus aria-hidden />{t('New code')}</Button>;

  return (
    <>
      <PageHeader title={t('Promo codes')} note={t('Buyers type a code in the order form and pay less.')}>{!!data?.length && add}</PageHeader>
      <ErrorNote>{error || problem}</ErrorNote>
      {!data && !error && <Skeleton label={t('Loading…')} />}
      {data?.length === 0 && <Empty icon={TicketPercent} title={t('Give buyers a reason to order today')} text={t('Make a code like EID10, put it in your post, and see how many orders it brings.')}>{add}</Empty>}
      {!!data?.length && (
        <ul className="grid gap-5 lg:grid-cols-2">
          {data.map((d) => {
            const full = d.maxUses !== null && d.orders >= d.maxUses;
            const works = d.active && !d.over && !full;
            return (
              <li key={d.id} className="card flex flex-col gap-6 p-5 sm:p-7">
                <div className="flex items-start justify-between gap-4">
                  <div className={`min-w-0 ${works ? '' : 'opacity-45'}`}>
                    <button type="button" title={t('Copy')} onClick={() => void navigator.clipboard.writeText(d.code).then(() => toast(t('Copied.')))} className="group -mx-2 flex max-w-full items-center gap-2.5 rounded-xl px-2 text-left transition-colors hover:bg-field">
                      <span className="truncate text-[28px] font-semibold leading-10 tracking-[-0.02em]">{d.code}</span>
                      <Copy aria-hidden size={17} className="shrink-0 text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 [@media(hover:none)]:opacity-100" />
                    </button>
                    <p className="mt-0.5 text-[17px] text-slate">{d.minSubtotal > 0 ? t('{offer} from {amount}', { offer: gives(t, d), amount: formatTaka(d.minSubtotal) }) : gives(t, d)}</p>
                  </div>
                  <Switch aria-label={t('{code} works', { code: d.code })} checked={d.active} disabled={d.over} onChange={(e) => {
                    const active = e.target.checked;
                    void change(() => api(`/shops/${shop.id}/discounts/${d.id}`, { method: 'PATCH', body: JSON.stringify({ active }) }), data.map((x) => (x.id === d.id ? { ...x, active } : x)));
                  }} />
                </div>
                <dl className="grid grid-cols-3 gap-4 border-t border-line pt-5">
                  {([['Orders', formatNumber(d.orders)], ['Sales', formatTaka(d.sales)], ['Taken off', formatTaka(d.given)]] as const).map(([label, value]) => (
                    <div key={label}><dt className="text-sm text-muted">{t(label)}</dt><dd className="mt-0.5 text-[19px] font-semibold tracking-[-0.025em] tabular-nums">{value}</dd></div>
                  ))}
                </dl>
                <div className="mt-auto flex min-h-9 items-center justify-between gap-3 text-[15px] text-muted">
                  {asking === d.id ? (
                    <>
                      <span className="min-w-0 text-ink">{t('Delete this code? Orders keep their discount.')}</span>
                      <span className="flex shrink-0 gap-2">
                        <Button kind="danger" onClick={() => void change(() => api(`/shops/${shop.id}/discounts/${d.id}`, { method: 'DELETE' }), data.filter((x) => x.id !== d.id))}>{t('Delete')}</Button>
                        <Button kind="secondary" onClick={() => setAsking('')}>{t('Keep')}</Button>
                      </span>
                    </>
                  ) : (
                    <>
                      <span>{limits(t, d, full)}</span>
                      <button type="button" aria-label={t('Delete {code}', { code: d.code })} onClick={() => setAsking(d.id)} className="grid size-9 place-items-center rounded-full transition-colors hover:bg-field hover:text-danger"><Trash2 aria-hidden size={18} strokeWidth={1.7} /></button>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {adding && (
        <Sheet label={t('New code')} onClose={() => setAdding(false)}>
          <NewCode
            onMade={(d) => {
              setData([{ ...d, orders: 0, sales: 0, given: 0 }, ...(data ?? [])]);
              setAdding(false);
              toast(t('{code} works now.', { code: d.code }));
            }}
          />
        </Sheet>
      )}
    </>
  );
}

type T = ReturnType<typeof useT>;
const gives = (t: T, d: { kind: DiscountKind; value: number }) =>
  d.kind === 'delivery' ? t('Free delivery') : t('{amount} off', { amount: d.kind === 'percent' ? `${formatNumber(d.value)}%` : formatTaka(d.value) });

function limits(t: T, d: Discount, full: boolean) {
  if (d.over) return t('Ended on {day}.', { day: longDay(d.endsOn!) });
  if (full) return t('Used up.');
  return [
    d.endsOn && t('Until {day}.', { day: longDay(d.endsOn) }),
    d.maxUses !== null && t('{n} left.', { n: d.maxUses - d.orders }),
    d.oncePerBuyer ? t('Once per buyer.') : t('Buyers can use it again.'),
  ].filter(Boolean).join(' ');
}

function NewCode({ onMade }: { onMade: (d: Omit<Discount, 'orders' | 'sales' | 'given'>) => void }) {
  const t = useT();
  const { shop } = useShop();
  const [kind, setKind] = useState<DiscountKind>('percent');
  const [form, setForm] = useState({ code: '', value: '', min: '', maxUses: '', endsOn: '' });
  const [once, setOnce] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (key: keyof typeof form) => (e: { target: { value: string } }) => {
    setForm({ ...form, [key]: e.target.value });
    setErrors({});
  };
  const whole = (s: string) => Number(toAsciiDigits(s).trim() || NaN);
  const value = kind === 'delivery' ? 0 : kind === 'percent' ? whole(form.value) : takaToPaisa(form.value);
  const min = form.min.trim() ? takaToPaisa(form.min) : 0;

  async function submit(e: FormEvent) {
    e.preventDefault();
    const maxUses = form.maxUses.trim() ? whole(form.maxUses) : null;
    const found: Record<string, string> = {};
    if (!/^[A-Z0-9]{3,20}$/.test(cleanCode(form.code))) found.code = 'Use 3 to 20 English letters and digits, like EID10.';
    if (kind === 'percent' && !(Number.isInteger(value) && value! >= 1 && value! <= 90)) found.value = 'Enter 1 to 90 percent.';
    if (kind === 'amount' && !value) found.value = 'Enter an amount in taka.';
    if (min === null) found.minSubtotal = 'Enter an amount in taka.';
    if (maxUses !== null && !(Number.isInteger(maxUses) && maxUses > 0)) found.maxUses = 'Enter 1 or more.';
    setErrors(found);
    if (Object.keys(found).length) return;
    setBusy(true);
    setError('');
    try {
      onMade(await api(`/shops/${shop.id}/discounts`, { method: 'POST', body: JSON.stringify({ code: form.code, kind, value, minSubtotal: min, maxUses, oncePerBuyer: once, endsOn: form.endsOn || null }) }));
    } catch (err) {
      const fields = fieldErrors(err);
      if (fields) setErrors(fields);
      else setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} noValidate className="flex flex-col gap-5">
      <h2 className="px-1 text-[32px] font-semibold leading-tight tracking-[-0.03em]">{t('New code')}</h2>
      <ErrorNote>{error}</ErrorNote>
      <Card>
        <Field label={t('Code')} hint={t('What buyers type. Capital or small letters both work.')} error={errors.code}>
          <input autoFocus className={`${inputClass} !h-14 text-xl font-semibold uppercase placeholder:font-normal`} placeholder={'EID10'} autoComplete="off" spellCheck={false} maxLength={24} value={form.code} onChange={set('code')} />
        </Field>
        <div className="flex flex-col gap-2">
          <span className="text-[15px] font-medium">{t('What it gives')}</span>
          <Segments label={t('What it gives')} value={kind} onChange={(k) => { setKind(k); setForm({ ...form, value: '' }); setErrors({}); }} options={[['percent', t('Percent off')], ['amount', t('Taka off')], ['delivery', t('Free delivery')]]} className="w-full [&>button]:flex-1" />
        </div>
        {kind !== 'delivery' && (
          <Field label={kind === 'percent' ? t('Percent') : t('Amount')} error={errors.value}>
            {kind === 'percent' ? <input inputMode="numeric" className={inputClass} placeholder="10" value={form.value} onChange={set('value')} /> : <TakaInput placeholder="100" value={form.value} onChange={set('value')} />}
          </Field>
        )}
      </Card>
      <Card title={t('Limits')} note={t('All of these are optional.')}>
        <Field label={t('Smallest order')} hint={t('What the products must come to, without delivery.')} error={errors.minSubtotal}><TakaInput placeholder="1500" value={form.min} onChange={set('min')} /></Field>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t('Last day')} error={errors.endsOn}><input type="date" className={inputClass} value={form.endsOn} onChange={set('endsOn')} /></Field>
          <Field label={t('Number of orders')} error={errors.maxUses}><input inputMode="numeric" className={inputClass} placeholder={t('No limit')} value={form.maxUses} onChange={set('maxUses')} /></Field>
        </div>
        <label className="flex cursor-pointer items-center justify-between gap-4 text-[15px]"><span><span className="block font-medium">{t('Once per buyer')}</span><span className="block text-muted">{t('Known by their phone number.')}</span></span><Switch checked={once} onChange={(e) => setOnce(e.target.checked)} /></label>
      </Card>
      <Button type="submit" disabled={busy} className="!h-12 text-[17px]">{busy ? t('Saving…') : t('Make code')}</Button>
    </form>
  );
}
