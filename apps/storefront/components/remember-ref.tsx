'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { rememberRef } from '@/lib/ref';
import { countView } from '@/lib/visits';

/** Remembers which post brought this buyer, and counts the visit. */
export function RememberRef({ subdomain }: { subdomain: string }) {
  const path = usePathname();
  useEffect(rememberRef, []);
  useEffect(() => {
    // React runs effects twice in development, and pages opened in the background are not seen yet.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const count = () => {
      if (document.visibilityState !== 'visible') return;
      document.removeEventListener('visibilitychange', count);
      timer = setTimeout(() => countView(subdomain), 0);
    };
    document.addEventListener('visibilitychange', count);
    count();
    return () => {
      document.removeEventListener('visibilitychange', count);
      clearTimeout(timer);
    };
  }, [subdomain, path]);
  return null;
}
