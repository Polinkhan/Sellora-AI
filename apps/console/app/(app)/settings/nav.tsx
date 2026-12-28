'use client';

import { ChevronRight, CircleUserRound, CreditCard, Database, Globe, MessageCircle, ShieldCheck, Sparkles, Store, Truck, UsersRound, type LucideIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useT } from '@/lib/i18n';
import { useShop } from '@/lib/shop';

type Row = { href: string; icon: LucideIcon; title: string; show?: boolean };

/** Every page of the settings, in groups. A list on phones, a menu beside the page on a computer. */
export function SettingsNav() {
  const t = useT();
  const path = usePathname();
  const { canEdit, isOwner } = useShop();
  const groups: Row[][] = [
    [
      { href: '/settings/shop', icon: Store, title: 'Shop', show: true },
      { href: '/settings/couriers', icon: Truck, title: 'Couriers', show: true },
      { href: '/settings/checks', icon: ShieldCheck, title: 'Order checks', show: canEdit },
      { href: '/settings/channels', icon: MessageCircle, title: 'Facebook and WhatsApp', show: canEdit },
      { href: '/settings/domain', icon: Globe, title: 'Your own domain', show: isOwner },
    ],
    [
      { href: '/settings/plan', icon: CreditCard, title: 'Plan and payments', show: isOwner },
      { href: '/settings/credits', icon: Sparkles, title: 'AI credits', show: canEdit },
      { href: '/settings/staff', icon: UsersRound, title: 'Staff', show: isOwner },
    ],
    [
      { href: '/settings/account', icon: CircleUserRound, title: 'Your account', show: true },
      { href: '/settings/data', icon: Database, title: 'Your data', show: canEdit },
    ],
  ];
  return (
    <nav aria-label={t('Settings')} className="flex flex-col gap-4">
      {groups.map((rows, i) => (
        <ul key={i} className="max-lg:card max-lg:overflow-hidden max-lg:py-1.5 lg:flex lg:flex-col lg:gap-px lg:border-b lg:border-line lg:pb-4 lg:last:border-0">
          {rows.filter((r) => r.show).map((r) => {
            const here = path === r.href;
            return (
              <li key={r.href}>
                <Link href={r.href} aria-current={here ? 'page' : undefined} className={`flex h-13 items-center gap-3.5 px-5 text-[17px] transition-colors lg:h-10 lg:gap-3 lg:rounded-xl lg:px-3 lg:text-[15px] ${here ? 'lg:bg-field-strong lg:font-medium' : 'hover:bg-field'}`}>
                  <r.icon aria-hidden size={19} strokeWidth={1.8} className={here ? 'text-brand' : 'text-muted'} />
                  <span className="flex-1 truncate">{t(r.title)}</span>
                  <ChevronRight aria-hidden size={18} className="text-muted lg:hidden" />
                </Link>
              </li>
            );
          })}
        </ul>
      ))}
    </nav>
  );
}
