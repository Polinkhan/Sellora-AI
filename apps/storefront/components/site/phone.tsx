'use client';

import type { Language } from '@sellora/shared';
import { useState } from 'react';

/** A phone with a real sample shop in it. The buttons change the shop's look. */
export function Phone({ lang, looks, label, title, hint }: { lang: Language; looks: { id: string; name: string }[]; label: string; title: string; hint: string }) {
  const [look, setLook] = useState(looks[0]!.id);
  const [ready, setReady] = useState(true);
  return (
    <figure className="mx-auto w-full max-w-[375px]">
      <div className="overflow-hidden rounded-[2.25rem] border-[10px] border-ink bg-white">
        <iframe
          title={title}
          src={`/example/${lang}/${look}`}
          onLoad={() => setReady(true)}
          className={`block h-[600px] w-full transition-opacity duration-200 motion-reduce:transition-none sm:h-[640px] ${ready ? 'opacity-100' : 'opacity-0'}`}
        />
      </div>
      <div role="group" aria-label={label} className="mt-4 grid grid-cols-4 rounded-xl border border-line bg-white p-1">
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
            className={`h-11 rounded-lg text-sm font-semibold ${l.id === look ? 'bg-brand text-white' : 'text-slate hover:text-ink'}`}
          >
            {l.name}
          </button>
        ))}
      </div>
      <figcaption className="mt-3 text-sm text-slate">{hint}</figcaption>
    </figure>
  );
}
