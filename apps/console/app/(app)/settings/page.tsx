'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** On a phone the menu itself is this page. On a computer there is room to open the first one beside it. */
export default function SettingsPage() {
  const router = useRouter();
  useEffect(() => {
    if (window.matchMedia('(min-width: 1024px)').matches) router.replace('/settings/shop');
  }, [router]);
  return null;
}
