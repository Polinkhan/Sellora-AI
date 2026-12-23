'use client';

import { PLAN_FEATURES, PLAN_NAMES, type Plan, type StaffRole } from '@sellora/shared';
import Link from 'next/link';
import { useState, type FormEvent } from 'react';
import { Badge, Button, Card, ErrorNote, Field, PageHeader, dateTime, inputClass } from '@/components/ui';
import { api, errorMessage, type Staff } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

const ROLES: Record<StaffRole, { name: string; can: string }> = {
  order_handler: { name: 'Order handler', can: 'Works on orders and customers. Can see products but not change them.' },
  manager: { name: 'Manager', can: 'Can do everything except staff and billing.' },
};

export default function StaffPage() {
  const t = useT();
  const { isOwner } = useShop();
  if (!isOwner) return <ErrorNote>{t('Only the shop owner can manage staff.')}</ErrorNote>;
  return <StaffList />;
}

function StaffList() {
  const t = useT();
  const { shop } = useShop();
  const { data, setData, error: loadError } = useShopData<Staff>('/staff');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<StaffRole>('order_handler');
  const [removing, setRemoving] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const plan = (shop.plan ?? 'basic') as Plan;
  const limit = PLAN_FEATURES[plan].staff;

  async function run(path: string, method: string, body?: object) {
    setBusy(true);
    setError('');
    try {
      setData(await api<Staff>(`/shops/${shop.id}/staff${path}`, { method, body: body && JSON.stringify(body) }));
      return true;
    } catch (e) {
      setError(errorMessage(e));
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function invite(e: FormEvent) {
    e.preventDefault();
    if (await run('/invites', 'POST', { phone, role })) setPhone('');
  }

  const used = data ? data.members.filter((m) => m.role !== 'owner').length + data.invites.length : 0;
  return (
    <>
      <Link href="/settings" className="self-start text-sm font-semibold text-brand hover:underline">{t('Back to settings')}</Link>
      <PageHeader title={t('Staff')} note={t('{used} of {limit} places used on your {plan} plan.', { used, limit, plan: PLAN_NAMES[plan] })} />
      <ErrorNote>{loadError || error}</ErrorNote>
      <Card title={t('Invite someone')}>
        <form onSubmit={invite} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <Field label={t('Their mobile number')}><input type="tel" required className={inputClass} placeholder="01XXXXXXXXX" value={phone} onChange={(e) => setPhone(e.target.value)} /></Field>
          <Field label={t('Role')}>
            <select className={inputClass} value={role} onChange={(e) => setRole(e.target.value as StaffRole)}>
              {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{t(r.name)}</option>)}
            </select>
          </Field>
          <Button type="submit" disabled={busy}>{t('Send invitation')}</Button>
        </form>
        <p className="text-sm text-muted">{t(ROLES[role].can)} {t('They sign in with this number to join. The invitation works for 7 days.')}</p>
      </Card>
      {data && (
        <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-white">
          {data.members.map((m) => (
            <li key={m.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <span>
                <span className="block font-semibold">{m.name ?? m.phone}</span>
                {m.name && <span className="block text-sm text-muted">{m.phone}</span>}
              </span>
              {m.role === 'owner' ? (
                <Badge tone="brand">{t('Owner')}</Badge>
              ) : removing === m.id ? (
                <span className="flex flex-wrap items-center gap-2 text-sm">
                  {t('Remove this person? They lose access right away.')}
                  <Button kind="danger" disabled={busy} onClick={() => run(`/${m.id}`, 'DELETE')}>{t('Remove')}</Button>
                  <Button kind="secondary" onClick={() => setRemoving('')}>{t('Keep')}</Button>
                </span>
              ) : (
                <span className="flex items-center gap-2">
                  <select aria-label={t('Role')} disabled={busy} className={`${inputClass} w-44`} value={m.role} onChange={(e) => run(`/${m.id}`, 'PATCH', { role: e.target.value })}>
                    {Object.entries(ROLES).map(([k, r]) => <option key={k} value={k}>{t(r.name)}</option>)}
                  </select>
                  <Button kind="danger" onClick={() => setRemoving(m.id)}>{t('Remove')}</Button>
                </span>
              )}
            </li>
          ))}
          {data.invites.map((i) => (
            <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
              <span>
                <span className="block font-semibold">{i.phone}</span>
                <span className="block text-sm text-muted">{t('{role}, invited. Open until {date}.', { role: t(ROLES[i.role].name), date: dateTime(i.expiresAt) })}</span>
              </span>
              <Button kind="secondary" disabled={busy} onClick={() => run(`/invites/${i.id}`, 'DELETE')}>{t('Cancel invitation')}</Button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
