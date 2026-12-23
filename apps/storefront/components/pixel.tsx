'use client';

import { usePathname } from 'next/navigation';
import { useEffect } from 'react';
import { track } from '@/lib/pixel';

/** The seller's own Facebook Pixel, so their ads can be measured. Loads after the page is usable. */
export function Pixel({ id }: { id: string }) {
  const path = usePathname();
  useEffect(() => {
    const w = window as Window & { fbq?: Fbq; _fbq?: Fbq };
    if (!w.fbq) {
      // Meta's loader: calls made before the script arrives wait in a queue.
      const fbq: Fbq = Object.assign((...args: unknown[]) => void (fbq.callMethod ? fbq.callMethod(...args) : fbq.queue.push(args)), {
        queue: [] as unknown[],
        loaded: true,
        version: '2.0',
      });
      w.fbq = w._fbq = fbq;
      const script = document.createElement('script');
      script.async = true;
      script.src = 'https://connect.facebook.net/en_US/fbevents.js';
      document.head.append(script);
      fbq('init', id);
    }
    track('PageView');
  }, [id, path]);
  return null;
}

type Fbq = ((...args: unknown[]) => void) & { callMethod?: (...args: unknown[]) => void; queue: unknown[]; loaded: boolean; version: string };
