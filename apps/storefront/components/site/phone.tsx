'use client';

import type { Language } from '@sellora/shared';
import { segmentClass } from '@sellora/ui';
import { useState, type ReactNode } from 'react';

export function Device({ className = '', children }: { className?: string; children: ReactNode }) {
  return (
    <div className={`rounded-[54px] bg-[#0b0b0c] p-[11px] shadow-[inset_0_0_0_2px_#3a3a3c,0_50px_90px_-30px_rgb(0_0_0/0.45)] ${className}`}>
      <div className="relative overflow-hidden rounded-[43px] bg-white">
        {children}
        <span aria-hidden className="pointer-events-none absolute left-1/2 top-3 z-10 h-[26px] w-[88px] -translate-x-1/2 rounded-full bg-black" />
      </div>
    </div>
  );
}

/** A phone with a real sample shop in it. The buttons change the shop's look. */
export function Phone({ lang, looks, label, title, hint }: { lang: Language; looks: { id: string; name: string }[]; label: string; title: string; hint: string }) {
  const [look, setLook] = useState(looks[0]!.id);
  const [ready, setReady] = useState(true);
  return (
    <figure className="mx-auto flex w-full max-w-[380px] flex-col items-center">
      <Device className="w-full">
        <div className="h-[680px] pt-11">
          <iframe
            title={title}
            src={`/example/${lang}/${look}`}
            loading="lazy"
            onLoad={() => setReady(true)}
            className={`block size-full transition-opacity duration-200 ${ready ? 'opacity-100' : 'opacity-0'}`}
          />
        </div>
      </Device>
      <div role="group" aria-label={label} className="mt-8 flex max-w-full overflow-x-auto rounded-full bg-field p-1">
        {looks.map((l) => (
          <button
            key={l.id}
            type="button"
            aria-pressed={l.id === look}
            onClick={() => {
              if (l.id === look) return;
              setReady(false);
              setLook(l.id);
            }}
            className={segmentClass(l.id === look)}
          >
            {l.name}
          </button>
        ))}
      </div>
      <figcaption className="mt-4 text-center text-[15px] text-muted">{hint}</figcaption>
    </figure>
  );
}
