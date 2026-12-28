'use client';

import { REPORT_REASON_NAMES } from '@sellora/shared';
import { Button, Card, ErrorNote, PageHeader, Skeleton, dateTime } from '@sellora/ui';
import Link from 'next/link';
import { useState } from 'react';
import { Act } from '@/components/bits';
import { api, useAdmin, type Report } from '@/lib/api';

type Row = Report & { shop: { name: string; url: string; suspended: boolean } };

export default function ReportsPage() {
  const [closed, setClosed] = useState(false);
  const { data, error, reload } = useAdmin<Row[]>(`/reports?closed=${closed}`);
  return (
    <>
      <PageHeader title={closed ? 'Closed reports' : 'Open reports'} note="Sent by buyers from the shop's page. The seller never sees them."><Button kind="secondary" onClick={() => setClosed(!closed)}>{closed ? 'Show open' : 'Show closed'}</Button></PageHeader>
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <Skeleton label="Loading…" />}
      {data && !data.length && <p className="text-[15px] leading-6 text-muted">{closed ? 'No closed reports.' : 'Nothing waits for you.'}</p>}
      {data?.map((r) => (
        <Card key={r.id} title={REPORT_REASON_NAMES[r.reason].en}>
          <p className="whitespace-pre-line text-sm">{r.text}</p>
          <p className="text-[15px] leading-6 text-muted">
            <Link href={`/shops/${r.shopId}`} className="font-medium hover:text-brand">{r.shop.name}</Link>{r.shop.suspended && ' (closed by us)'}, <a href={r.shop.url} target="_blank" rel="noreferrer" className="hover:underline">open the shop</a>, {dateTime(r.createdAt)}{r.phone && <>, call back: <a href={`tel:${r.phone}`} className="font-semibold">{r.phone}</a></>}
          </p>
          {r.closedAt ? <p className="text-[15px] leading-6 text-muted">{r.answer} ({dateTime(r.closedAt)})</p> : <div><Act label="Close this report" note="What you did about it" run={async (note) => { await api(`/admin/reports/${r.id}/close`, 'POST', { note }); reload(); }} /></div>}
        </Card>
      ))}
    </>
  );
}
