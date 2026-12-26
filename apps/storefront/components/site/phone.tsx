'use client';

import type { Language } from '@sellora/shared';
import { useState } from 'react';

/** A phone with a real sample shop in it. The buttons change the shop's look. */
export function Phone({ lang, looks, label, title, hint }: { lang: Language; looks: { id: string; name: string }[]; label: string; title: string; hint: string }) {
  const [look, setLook] = useState(looks[0]!.id);
  const [ready, setReady] = useState(true);
  return (
    <figure className="mx-auto w-full max-w-[356px]">
      <div role="group" aria-label={label} className="mb-5 grid grid-cols-4 gap-0.5 rounded-xl bg-white/[0.09] p-1 ring-1 ring-white/10">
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
            className={`h-10 rounded-lg text-sm font-semibold transition-colors focus-visible:outline-white ${l.id === look ? 'bg-white text-deep' : 'text-white/75 hover:text-white'}`}
          >
            {l.name}
          </button>
        ))}
      </div>
      <div className="rounded-[2.9rem] bg-[#020c09] p-2.5 shadow-[0_0_0_1.5px_rgb(255_255_255/0.16),0_50px_80px_-30px_rgb(2_12_9/0.75)]">
        <div className="overflow-hidden rounded-[2.35rem] bg-white">
          <iframe
            title={title}
            src={`/example/${lang}/${look}`}
            onLoad={() => setReady(true)}
            className={`block h-[620px] w-full transition-opacity duration-200 sm:h-[660px] ${ready ? 'opacity-100' : 'opacity-0'}`}
          />
        </div>
      </div>
      <figcaption className="mt-5 text-center text-sm text-muted">{hint}</figcaption>
    </figure>
  );
}
