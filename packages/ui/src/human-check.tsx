'use client';

import { useEffect, useRef } from 'react';

type Turnstile = { render: (el: HTMLElement, options: object) => string; remove: (id: string) => void };
declare global {
  interface Window {
    turnstile?: Turnstile;
  }
}
const KEY = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? '';
let loading: Promise<void> | undefined;
const load = () =>
  (loading ??= new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      loading = undefined;
      reject(new Error('Turnstile did not load'));
    };
    document.head.append(script);
  }));

/** Cloudflare's check that a person is asking. Shows nothing without a site key. A token works once, so remount it after use. */
export function HumanCheck({ onToken, language, quiet }: { onToken: (token: string) => void; language?: string; /** Takes up no space until Cloudflare wants a click. */ quiet?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const tell = useRef(onToken);
  tell.current = onToken;
  useEffect(() => {
    if (!KEY) return;
    let id: string | undefined;
    let gone = false;
    load().then(
      () => {
        if (gone || !box.current || !window.turnstile) return;
        id = window.turnstile.render(box.current, { sitekey: KEY, language: language ?? 'auto', size: 'flexible', appearance: quiet ? 'interaction-only' : 'always', callback: (t: string) => tell.current(t), 'expired-callback': () => tell.current('') });
      },
      () => undefined,
    );
    return () => {
      gone = true;
      if (id) window.turnstile?.remove(id);
    };
  }, [language, quiet]);
  return KEY ? <div ref={box} className={quiet ? 'empty:hidden' : 'min-h-16'} /> : null;
}
