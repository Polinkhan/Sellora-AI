'use client';

import type { Language } from '@sellora/shared';
import { Mark } from '@sellora/ui';
import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage, type ShopSummary } from './api';
import { useLanguage, useT } from './i18n';

export type Person = { name: string | null; phone: string | null; email: string | null; language: Language };
type State = { shop: ShopSummary; shops: ShopSummary[]; user: Person };
type Current = State & {
  /** What they sign in with: their number, or their email without one. */
  contact: string;
  canEdit: boolean;
  isOwner: boolean;
  refresh: () => Promise<void>;
  switchShop: (id: string) => void;
};
const ShopContext = createContext<Current | null>(null);
export const CHOSEN = 'sellora-shop';

/** Loads the signed-in seller and their shops once for every console page. Sends visitors to sign-up. */
export function ShopProvider({ children }: { children: ReactNode }) {
  const t = useT();
  const router = useRouter();
  const { setLanguage } = useLanguage();
  const [state, setState] = useState<State | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const [me, shops] = await Promise.all([api<{ user: Person }>('/auth/me'), api<ShopSummary[]>('/shops/mine')]);
      const chosen = localStorage.getItem(CHOSEN);
      const shop = shops.find((s) => s.id === chosen) ?? shops[0];
      setLanguage(me.user.language);
      if (shop) setState({ shop, shops, user: me.user });
      else router.replace('/signup');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace('/signup');
      else setError(errorMessage(e));
    }
  }, [router, setLanguage]);

  useEffect(() => void refresh(), [refresh]);

  if (!state) {
    return (
      <div role="status" data-loading className="grid min-h-screen place-items-center p-8 text-center">
        <span className="flex flex-col items-center gap-5"><Mark size={56} className={error ? '' : 'animate-pulse'} /><span className={error ? 'text-danger' : 'sr-only'}>{error ? t(error) : t('Loading your shop…')}</span></span>
      </div>
    );
  }
  const { role } = state.shop;
  return (
    <ShopContext.Provider
      value={{
        ...state,
        contact: state.user.phone ?? state.user.email ?? '',
        canEdit: role !== 'order_handler',
        isOwner: role === 'owner',
        refresh,
        switchShop: (id) => {
          localStorage.setItem(CHOSEN, id);
          // A full load, so nothing from the other shop stays on screen.
          window.location.assign('/dashboard');
        },
      }}
    >
      {children}
    </ShopContext.Provider>
  );
}

export function useShop(): Current {
  const value = useContext(ShopContext);
  if (!value) throw new Error('useShop needs ShopProvider');
  return value;
}

/** Loads data for the current shop: path is relative to /shops/:shopId. */
export function useShopData<T>(path: string) {
  const { shop } = useShop();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    // A slow answer to an earlier path must not replace a newer one.
    let current = true;
    api<T>(`/shops/${shop.id}${path}`)
      .then((d) => {
        if (!current) return;
        setData(d);
        setError('');
      })
      .catch((e) => current && setError(errorMessage(e)));
    return () => {
      current = false;
    };
  }, [shop.id, path]);

  return { data, setData, error };
}
