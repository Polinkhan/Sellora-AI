'use client';

import { Badge, Button, ErrorNote, inputClass } from '@sellora/ui';
import { useState, type ReactNode } from 'react';
import { STATUS_NAMES, errorMessage, type PaymentStatus, type SubStatus } from '@/lib/api';

export function PlanBadge({ status, suspended }: { status: SubStatus; suspended?: boolean }) {
  if (suspended) return <Badge tone="danger">Closed by us</Badge>;
  return <Badge tone={status === 'active' ? 'brand' : status === 'trial' ? 'neutral' : 'danger'}>{STATUS_NAMES[status]}</Badge>;
}

export function PaymentBadge({ status }: { status: PaymentStatus }) {
  const names: Record<PaymentStatus, string> = { pending: 'Waiting', paid: 'Paid', failed: 'Failed', cancelled: 'Cancelled', review: 'Needs a look', refunded: 'Refunded' };
  return <Badge tone={status === 'paid' ? 'brand' : status === 'review' ? 'strong' : status === 'failed' ? 'danger' : 'neutral'}>{names[status]}</Badge>;
}

export function Table({ head, children, empty }: { head: string[]; children: ReactNode[]; empty: string }) {
  if (!children.length) return <p className="rounded-2xl border border-line bg-white px-5 py-10 text-center text-sm text-slate">{empty}</p>;
  return (
    <div className="overflow-x-auto rounded-2xl border border-line bg-white">
      <table className="w-full whitespace-nowrap text-left text-sm tabular-nums [&_td]:px-4 [&_td]:py-3 [&_th]:px-4 [&_th]:py-3">
        <thead className="border-b border-line text-muted"><tr>{head.map((h) => <th key={h} className="font-medium">{h}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">{children}</tbody>
      </table>
    </div>
  );
}

export function Pager({ page, pages, go }: { page: number; pages: number; go: (page: number) => void }) {
  if (pages < 2) return null;
  return (
    <div className="flex items-center gap-3 text-sm">
      <Button kind="secondary" disabled={page <= 1} onClick={() => go(page - 1)}>Newer</Button>
      <span className="text-muted">Page {page} of {pages}</span>
      <Button kind="secondary" disabled={page >= pages} onClick={() => go(page + 1)}>Older</Button>
    </div>
  );
}

/** A change to a shop: always with a reason, which goes in the log. */
export function Act({ label, danger, field, note = 'Reason, for the log', run }: { label: string; danger?: boolean; field?: ReactNode; note?: string; run: (note: string) => Promise<unknown> }) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  if (!open) return <Button kind={danger ? 'danger' : 'secondary'} onClick={() => setOpen(true)}>{label}</Button>;
  return (
    <form
      className="flex w-full flex-col gap-3 rounded-xl bg-paper p-4"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError('');
        try {
          await run(text);
          setOpen(false);
          setText('');
        } catch (err) {
          setError(errorMessage(err));
        } finally {
          setBusy(false);
        }
      }}
    >
      <p className="text-sm font-bold">{label}</p>
      {field}
      <input autoFocus aria-label={note} placeholder={note} value={text} onChange={(e) => setText(e.target.value)} required minLength={3} className={inputClass} />
      <ErrorNote>{error}</ErrorNote>
      <div className="flex gap-2">
        <Button type="submit" disabled={busy}>{busy ? 'Please wait…' : label}</Button>
        <Button kind="secondary" onClick={() => setOpen(false)}>Cancel</Button>
      </div>
    </form>
  );
}
