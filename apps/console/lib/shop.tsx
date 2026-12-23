'use client';

import { useRouter } from 'next/navigation';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { ApiError, api, errorMessage, type ShopSummary } from './api';

type Current = { shop: ShopSummary; phone: string; canEdit: boolean; refresh: () => Promise<void> };
const ShopContext = createContext<Current | null>(null);

/** Loads the signed-in seller's shop once for every console page. Sends visitors to sign-up. */
export function ShopProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [state, setState] = useState<{ shop: ShopSummary; phone: string } | null>(null);
  const [error, setError] = useState('');

  const refresh = useCallback(async () => {
    try {
      const me = await api<{ user: { phone: string } }>('/auth/me');
      const [shop] = await api<ShopSummary[]>('/shops/mine');
      if (shop) setState({ shop, phone: me.user.phone });
      else router.replace('/signup');
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) router.replace('/signup');
      else setError(errorMessage(e));
    }
  }, [router]);

  useEffect(() => void refresh(), [refresh]);

  if (!state) {
    return <p className={`p-8 ${error ? 'text-danger' : 'text-slate'}`}>{error || 'Loading your shop…'}</p>;
  }
  return (
    <ShopContext.Provider value={{ ...state, canEdit: state.shop.role !== 'order_handler', refresh }}>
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
