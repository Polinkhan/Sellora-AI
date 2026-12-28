'use client';

import { ChevronsLeftRight } from 'lucide-react';
import { useState } from 'react';

type Pic = { src: string; width: number; height: number };

/** Two photos of the same thing, one on the other. Dragging, or the arrow keys, moves the line between them. */
export function Compare({ before, after, words }: { before: Pic; after: Pic; words: { before: string; after: string; slider: string } }) {
  const [at, setAt] = useState(50);
  const tag = 'glass pointer-events-none absolute bottom-5 rounded-full px-4 py-2 text-[15px] font-medium transition-opacity duration-300';
  return (
    <div className="group relative mx-auto aspect-[4/5] w-full select-none overflow-hidden rounded-[28px] sm:rounded-[40px]">
      {/* eslint-disable @next/next/no-img-element -- already the right size */}
      <img src={after.src} width={after.width} height={after.height} alt="" loading="lazy" draggable={false} className="absolute inset-0 size-full object-cover" />
      <img src={before.src} width={before.width} height={before.height} alt="" loading="lazy" draggable={false} className="absolute inset-0 size-full object-cover" style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }} />
      {/* eslint-enable @next/next/no-img-element */}
      <span className={`${tag} left-5 ${at < 28 ? 'opacity-0' : ''}`}>{words.before}</span>
      <span className={`${tag} right-5 ${at > 72 ? 'opacity-0' : ''}`}>{words.after}</span>
      <span aria-hidden className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_12px_rgb(0_0_0/0.35)]" style={{ left: `${at}%` }}>
        <span className="float absolute left-1/2 top-1/2 grid size-13 -translate-1/2 place-items-center rounded-full bg-white text-ink transition-transform duration-300 ease-spring group-active:scale-90 group-has-focus-visible:outline-3 group-has-focus-visible:outline-offset-2 group-has-focus-visible:outline-brand"><ChevronsLeftRight size={22} strokeWidth={1.8} /></span>
      </span>
      <input type="range" min={0} max={100} value={at} aria-label={words.slider} aria-valuetext={`${at}%`} onChange={(e) => setAt(Number(e.target.value))} className="absolute inset-0 size-full cursor-ew-resize touch-pan-y opacity-0" />
    </div>
  );
}
