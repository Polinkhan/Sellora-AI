'use client';

import type { Language } from '@sellora/shared';
import { useEffect, useState } from 'react';
import { localDigits, textFor } from '@/lib/text';

/** Counts down to a real end time, then disappears. It never restarts for a new visitor. */
export function Countdown({ endsAt, heading, language }: { endsAt: string; heading: string; language: Language }) {
  const t = textFor(language);
  // The server and the buyer's clock differ, so the time appears after the page loads.
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  if (now === null) return null;
  const left = Math.floor((new Date(endsAt).getTime() - now) / 1000);
  if (left <= 0) return null;
  const parts: [number, string][] = [
    [Math.floor(left / 86_400), t.days],
    [Math.floor(left / 3600) % 24, t.hours],
    [Math.floor(left / 60) % 60, t.minutes],
    [left % 60, t.seconds],
  ];
  return (
    <section className="bg-brand px-4 py-14 text-center text-white">
      {heading && <h2 className="text-2xl font-semibold tracking-[-0.025em]">{heading}</h2>}
      <p role="timer" className="mt-3 flex justify-center gap-6 tabular-nums">
        {parts.map(([n, label]) => (
          <span key={label} className="min-w-12"><span className="block text-5xl font-semibold tracking-[-0.04em]">{localDigits(n, language)}</span><span className="text-sm">{label}</span></span>
        ))}
      </p>
    </section>
  );
}
