'use client';

import { CornerDownLeft, FileText, Package, Plus, Search, ShoppingBag, type LucideIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { api, type OrderPage, type Product } from '@/lib/api';
import { formatTaka, useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';
import { useNav } from './shell';

const OPEN = 'sellora:find';
export const openFinder = () => window.dispatchEvent(new Event(OPEN));

type Hit = { href: string; title: string; note?: string; icon: LucideIcon };

/** Find an order, a product or a page from anywhere. Opens with Ctrl K, ⌘K or the search button. */
export function Finder() {
  const t = useT();
  const router = useRouter();
  const { shop, canEdit } = useShop();
  const nav = useNav();
  const box = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Hit[]>([]);
  const [at, setAt] = useState(0);

  useEffect(() => {
    const show = () => {
      if (box.current?.open) return;
      setQ('');
      setFound([]);
      setAt(0);
      box.current?.showModal();
    };
    const key = (e: globalThis.KeyboardEvent) => {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey)) return;
      e.preventDefault();
      show();
    };
    window.addEventListener(OPEN, show);
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener(OPEN, show);
      window.removeEventListener('keydown', key);
    };
  }, []);

  const term = q.trim();
  useEffect(() => {
    if (term.length < 2) return setFound([]);
    let current = true;
    const timer = setTimeout(async () => {
      const search = encodeURIComponent(term);
      const [orders, products] = await Promise.all([
        api<OrderPage>(`/shops/${shop.id}/orders?search=${search}`).catch(() => null),
        api<Product[]>(`/shops/${shop.id}/products`).catch(() => []),
      ]);
      if (!current) return;
      setFound([
        ...(orders?.orders ?? []).slice(0, 5).map((o) => ({ href: `/orders/${o.id}`, title: `${o.name}, #${o.number}`, note: formatTaka(o.total), icon: ShoppingBag })),
        ...products.filter((p) => p.name.toLowerCase().includes(term.toLowerCase())).slice(0, 5).map((p) => ({ href: `/products/${p.id}`, title: p.name, note: formatTaka(p.price), icon: Package })),
      ]);
    }, 200);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [term, shop.id]);

  const pages: Hit[] = [
    { href: '/orders/new', title: t('Add order'), icon: Plus },
    ...(canEdit ? [{ href: '/products/new', title: t('Add product'), icon: Plus }, { href: '/posts/new', title: t('New post'), icon: Plus }] : []),
    ...nav.map((n) => ({ href: n.href, title: t(n.label), icon: n.icon })),
    ...(canEdit
      ? [['/orders/incomplete', 'Incomplete orders'], ['/posts/calendar', 'Content calendar'], ['/settings/plan', 'Plan and payments'], ['/settings/couriers', 'Couriers'], ['/settings/channels', 'Facebook and WhatsApp'], ['/settings/checks', 'Order checks'], ['/settings/staff', 'Staff'], ['/settings/domain', 'Your own domain']].map(([href, title]) => ({ href: href!, title: t(title!), icon: FileText }))
      : []),
  ];
  const hits = [...found, ...(term ? pages.filter((p) => p.title.toLowerCase().includes(term.toLowerCase())) : pages.slice(0, 9))];
  const chosen = Math.min(at, Math.max(0, hits.length - 1));

  const go = (hit?: Hit) => {
    if (!hit) return;
    box.current?.close();
    router.push(hit.href);
  };
  const key = (e: KeyboardEvent) => {
    const step = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0;
    if (step && hits.length) {
      e.preventDefault();
      const next = (chosen + step + hits.length) % hits.length;
      setAt(next);
      list.current?.children[next]?.scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
      e.preventDefault();
      go(hits[chosen]);
    }
  };

  return (
    <dialog
      ref={box}
      aria-label={t('Search')}
      onClick={(e) => e.target === box.current && box.current.close()}
      className="m-auto mt-[12vh] w-[min(36rem,calc(100vw-2rem))] overflow-hidden rounded-2xl bg-white p-0 text-ink shadow-[0_32px_80px_-20px_rgb(6_37_29/0.6)] backdrop:bg-deep/55 backdrop:backdrop-blur-[2px] open:animate-in"
    >
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search aria-hidden size={18} className="shrink-0 text-muted" />
        <input
          autoFocus
          role="combobox"
          aria-expanded
          aria-controls="finder-list"
          aria-activedescendant={hits.length ? `finder-${chosen}` : undefined}
          aria-label={t('Search')}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setAt(0);
          }}
          onKeyDown={key}
          placeholder={t('An order, a buyer, a product or a page')}
          className="h-14 w-full bg-transparent text-base outline-none placeholder:text-muted"
        />
      </div>
      <ul ref={list} id="finder-list" role="listbox" aria-label={t('Search')} className="max-h-[50vh] overflow-y-auto p-2">
        {hits.map((hit, i) => (
          <li key={hit.href} id={`finder-${i}`} role="option" aria-selected={i === chosen} onPointerMove={() => setAt(i)} onClick={() => go(hit)} className={`flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ${i === chosen ? 'bg-brand-tint' : ''}`}>
            <hit.icon aria-hidden size={18} className={i === chosen ? 'text-brand' : 'text-muted'} />
            <span className="min-w-0 flex-1 truncate text-[15px] font-medium">{hit.title}</span>
            {hit.note && <span className="text-sm tabular-nums text-muted">{hit.note}</span>}
            {i === chosen && <CornerDownLeft aria-hidden size={15} className="text-brand" />}
          </li>
        ))}
        {!hits.length && <li className="px-3 py-8 text-center text-[15px] text-muted">{t('Nothing matches this search.')}</li>}
      </ul>
    </dialog>
  );
}
