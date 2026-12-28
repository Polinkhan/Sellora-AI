'use client';

import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';
import { BackArrow, Badge, Button, Card, ErrorNote, PageHeader, backClass, buttonClass, inputClass } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { useT } from '@/lib/i18n';
import { useShop, useShopData } from '@/lib/shop';

type DomainView = {
  ready: boolean;
  included: boolean;
  domain: { host: string; status: 'waiting' | 'securing' | 'active'; losing: boolean; bought: string; record: { type: string; name: string; value: string } } | null;
};

export default function DomainPage() {
  const t = useT();
  const { shop, isOwner, refresh } = useShop();
  const { data, setData, error: loadError } = useShopData<DomainView>('/domain');
  const [host, setHost] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const domain = data?.domain;
  const active = domain?.status === 'active';

  // The links in the menu follow the domain.
  useEffect(() => void refresh(), [active, refresh]);

  async function run(method: string, path = '', body?: object) {
    setBusy(true);
    setError('');
    try {
      setData(await api<DomainView>(`/shops/${shop.id}/domain${path}`, { method, body: body && JSON.stringify(body) }));
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  const add = (e: FormEvent) => {
    e.preventDefault();
    void run('PUT', '', { host });
  };

  return (
    <>
      <Link href="/settings" className={`${backClass} lg:hidden`}><BackArrow />{t('Back to settings')}</Link>
      <PageHeader title={t('Your own domain')} note={t('Your shop also stays open at its Sellora AI address.')} />
      {!isOwner && <Card><p className="text-[15px] leading-6 text-muted">{t('Only the owner of the shop can change the domain.')}</p></Card>}
      {isOwner && <ErrorNote>{(loadError || error) && t(loadError || error)}</ErrorNote>}
      {data && !data.ready && <Card><p className="text-[15px] leading-6 text-muted">{t('Own domains open soon.')}</p></Card>}
      {data?.ready && !data.included && (
        <Card>
          <p className="text-[15px] leading-6 text-muted">{t('Your own domain is part of the Growth and Pro plans.')}{domain && ` ${t('Until then, visitors of {host} are sent to your Sellora AI address.', { host: domain.host })}`}</p>
          <Link href="/settings/plan" className={`${buttonClass('primary')} self-start`}>{t('See plans')}</Link>
        </Card>
      )}
      {data?.ready && data.included && !domain && (
        <Card title={t('Use a domain you bought')}>
          <p className="text-[15px] leading-6 text-muted">{t('Buy one from any company, such as Namecheap or a Bangladeshi host. Then write it here.')}</p>
          <form onSubmit={add} className="flex flex-wrap gap-3">
            <input aria-label={t('Domain')} value={host} onChange={(e) => setHost(e.target.value)} placeholder="rupkotha.com" autoCapitalize="none" spellCheck={false} required className={`${inputClass} !w-auto min-w-0 flex-1`} />
            <Button type="submit" disabled={busy}>{busy ? t('Please wait…') : t('Continue')}</Button>
          </form>
        </Card>
      )}
      {data?.ready && domain && (
        <Card>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="flex min-w-0 flex-wrap items-center gap-2 text-xl font-medium"><span className="break-all">{domain.host}</span><Badge tone={active ? 'brand' : 'neutral'}>{t({ waiting: 'Waiting for DNS', securing: 'Almost ready', active: 'Working' }[domain.status])}</Badge></p>
            <Button kind="secondary" disabled={busy} onClick={() => window.confirm(t('Remove {host} from your shop?', { host: domain.host })) && run('DELETE')}>{t('Remove')}</Button>
          </div>
          {active && !domain.losing && <p className="text-[15px] leading-6 text-muted">{t('Your shop opens at this address, and new posts use it. Keep the DNS record as it is.')} <a href={`https://${domain.host}`} target="_blank" rel="noreferrer" className="text-brand hover:underline">{t('Open it')}</a></p>}
          {domain.losing && <p className="text-sm text-danger">{t('The DNS record is gone or changed. Put it back within two days, or this address stops working.')}</p>}
          {domain.status === 'securing' && <p className="text-[15px] leading-6 text-muted">{t('The record is right. We are making the security certificate, which can take an hour. You can close this page.')}</p>}
          {(domain.status === 'waiting' || domain.losing) && (
            <>
              <ol className="flex list-decimal flex-col gap-2 pl-5 text-[15px] leading-6 text-muted">
                <li>{t('Sign in where you bought {domain} and open its DNS settings.', { domain: domain.bought })}</li>
                <li>{t('Remove any other record with the name “{name}”. Then add this one:', { name: domain.record.name })}</li>
              </ol>
              <dl className="grid gap-x-6 gap-y-2 rounded-2xl bg-field p-4 text-sm sm:grid-cols-[auto_auto_1fr]">
                {([['Type', domain.record.type], ['Name', domain.record.name], ['Value', domain.record.value]] as const).map(([label, value]) => (
                  <div key={label}><dt className="text-muted">{t(label)}</dt><dd className="select-all break-all font-mono font-medium">{value}</dd></div>
                ))}
              </dl>
              <ol start={3} className="flex list-decimal flex-col gap-2 pl-5 text-[15px] leading-6 text-muted">
                <li>{t('If your DNS is at Cloudflare, set this record to “DNS only”.')}</li>
                {domain.record.name === 'www' && <li>{t('So that {domain} without www works too, forward it to https://{host} in the same place.', { domain: domain.bought, host: domain.host })}</li>}
                <li>{t('Save, and check here. Most changes work within an hour, some take a day. We also check by ourselves.')}</li>
              </ol>
              <Button className="self-start" disabled={busy} onClick={() => run('POST', '/check')}>{busy ? t('Checking…') : t('Check now')}</Button>
            </>
          )}
        </Card>
      )}
    </>
  );
}
