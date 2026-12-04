'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { api, storefrontUrl, type ShopSummary } from '@/lib/api';

export default function DashboardPage() {
  const router = useRouter();
  const [shops, setShops] = useState<ShopSummary[] | null>(null);
  const [phone, setPhone] = useState('');

  useEffect(() => {
    api<{ user: { phone: string } }>('/auth/me')
      .then(async (me) => {
        setPhone(me.user.phone);
        const mine = await api<ShopSummary[]>('/shops/mine');
        if (!mine.length) router.replace('/signup');
        else setShops(mine);
      })
      .catch(() => router.replace('/signup'));
  }, [router]);

  async function logout() {
    await api('/auth/logout', { method: 'POST' });
    router.replace('/signup');
  }

  if (!shops) {
    return <main className="p-8 text-slate">Loading your shop…</main>;
  }

  const shop = shops[0]!;
  const url = storefrontUrl(shop.subdomain);
  const trialEnds = shop.trialEndsAt
    ? new Date(shop.trialEndsAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })
    : null;

  return (
    <main className="mx-auto flex max-w-4xl flex-col gap-6 px-6 py-8">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">{shop.name}</h1>
          <p className="mt-1 text-sm text-muted">Signed in as {phone}</p>
        </div>
        <button onClick={logout} className="h-10 rounded-xl border border-line bg-white px-4 text-sm font-semibold hover:border-ink">
          Sign out
        </button>
      </header>

      <section className="rounded-2xl bg-brand p-6 text-white">
        <p className="text-sm text-white/80">Your shop is live</p>
        <a href={url} target="_blank" rel="noreferrer" className="mt-1 block text-2xl font-bold underline-offset-4 hover:underline">
          {url.replace(/^https?:\/\//, '')}
        </a>
        <p className="mt-2 text-sm text-white/80">Next: add your first product and let AI build the page. That arrives in Phase 1 and 2.</p>
      </section>

      <div className="grid gap-4 sm:grid-cols-3">
        <Stat label="Plan" value={shop.plan ? shop.plan[0]!.toUpperCase() + shop.plan.slice(1) : '—'} note={shop.subscriptionStatus === 'trial' ? 'Free trial' : undefined} />
        <Stat label="Trial ends" value={trialEnds ?? '—'} />
        <Stat label="AI credits" value={String(shop.credits)} />
      </div>
    </main>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note?: string }) {
  return (
    <div className="rounded-2xl border border-line bg-white p-5">
      <p className="text-sm font-medium text-muted">{label}</p>
      <p className="mt-2 text-2xl font-bold tracking-tight">{value}</p>
      {note && <p className="mt-1 text-xs font-semibold text-brand">{note}</p>}
    </div>
  );
}
