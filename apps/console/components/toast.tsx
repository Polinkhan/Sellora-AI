'use client';

import { CircleCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

const EVENT = 'sellora:toast';
/** Says that something worked, for a moment, without moving the page. The text is already translated. */
export const toast = (text: string) => window.dispatchEvent(new CustomEvent(EVENT, { detail: text }));

export function Toasts() {
  const [shown, setShown] = useState<{ text: string; key: number } | null>(null);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const show = (e: Event) => {
      setShown({ text: (e as CustomEvent<string>).detail, key: Date.now() });
      clearTimeout(timer);
      timer = setTimeout(() => setShown(null), 3200);
    };
    window.addEventListener(EVENT, show);
    return () => {
      clearTimeout(timer);
      window.removeEventListener(EVENT, show);
    };
  }, []);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-4 z-50 flex justify-center px-4 print:hidden">
      {shown && <p key={shown.key} className="glass float flex animate-in items-center gap-2.5 rounded-full py-3 pl-4 pr-6 text-[15px] font-medium"><CircleCheck aria-hidden size={20} className="shrink-0 text-brand" />{shown.text}</p>}
    </div>
  );
}
