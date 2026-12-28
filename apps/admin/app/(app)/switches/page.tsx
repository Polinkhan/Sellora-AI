'use client';

import { SWITCHES, type SwitchKey } from '@sellora/shared';
import { Badge, Button, Card, ErrorNote, PageHeader, Skeleton } from '@sellora/ui';
import { useState } from 'react';
import { Act } from '@/components/bits';
import { api, errorMessage, useAdmin } from '@/lib/api';

type Row = { key: SwitchKey; off: boolean; note: string };

export default function SwitchesPage() {
  const { data, setData, error: loadError } = useAdmin<Row[]>('/switches');
  const [error, setError] = useState('');
  const set = async (key: SwitchKey, off: boolean, note = '') => setData(await api<Row[]>(`/admin/switches/${key}`, 'PUT', { off, note }));
  return (
    <>
      <PageHeader title="Switches" note="For emergencies. A change reaches every server within seconds." />
      <ErrorNote>{loadError || error}</ErrorNote>
      {!data && !loadError && <Skeleton label="Loading…" />}
      {data?.map((s) => (
        <Card key={s.key}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="flex items-center gap-2.5 text-[17px] font-semibold tracking-tight">{SWITCHES[s.key].name}<Badge tone={s.off ? 'danger' : 'brand'}>{s.off ? 'Off' : 'On'}</Badge></p>
              <p className="mt-1 text-[15px] leading-6 text-muted">{s.off ? s.note : `When off: ${SWITCHES[s.key].effect}`}</p>
            </div>
            {s.off ? <Button onClick={() => set(s.key, false).catch((e) => setError(errorMessage(e)))}>Switch on</Button> : <Act label="Switch off" danger run={(note) => set(s.key, true, note)} />}
          </div>
        </Card>
      ))}
    </>
  );
}
