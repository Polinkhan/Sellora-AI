'use client';

import { ErrorNote, PageHeader, Skeleton, dateTime } from '@sellora/ui';
import Link from 'next/link';
import { useState } from 'react';
import { Pager, Table } from '@/components/bits';
import { useAdmin, words } from '@/lib/api';

type Row = { id: string; action: string; who: string; shop: { id: string; name: string } | null; note: string; data: Record<string, unknown>; createdAt: string };

export default function LogPage() {
  const [page, setPage] = useState(1);
  const { data, error } = useAdmin<{ pages: number; log: Row[] }>(`/log?page=${page}`);
  return (
    <>
      <PageHeader title="Log" note="Everything the team changed. Nobody can edit this list." />
      <ErrorNote>{error}</ErrorNote>
      {!data && !error && <Skeleton label="Loading…" />}
      {data && (
        <Table head={['When', 'Who', 'What', 'Shop', 'Reason']} empty="Nobody changed anything yet.">
          {data.log.map((l) => {
            const { note: _, ...more } = l.data ?? {};
            return (
              <tr key={l.id}>
                <td>{dateTime(l.createdAt)}</td>
                <td>{l.who}</td>
                <td className="first-letter:uppercase">{words(l.action)}{Object.values(more).length > 0 && ` (${Object.values(more).join(', ')})`}</td>
                <td>{l.shop && <Link href={`/shops/${l.shop.id}`} className="text-brand hover:underline">{l.shop.name}</Link>}</td>
                <td className="whitespace-normal">{l.note}</td>
              </tr>
            );
          })}
        </Table>
      )}
      {data && <Pager page={page} pages={data.pages} go={setPage} />}
    </>
  );
}
