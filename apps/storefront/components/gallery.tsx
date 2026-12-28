'use client';

import { useRef, useState } from 'react';
import type { Product } from '@/lib/api';

/** Photos to swipe through on a phone, or to pick from below the large one. */
export function Gallery({ images, name, photoLabel }: { images: Product['images']; name: string; photoLabel: string }) {
  const [index, setIndex] = useState(0);
  const strip = useRef<HTMLDivElement>(null);
  if (!images.length) return <div className="flex aspect-square items-center justify-center rounded-2xl bg-paper text-8xl font-semibold text-ink/10">{name[0]}</div>;
  const go = (i: number) => strip.current?.scrollTo({ left: i * strip.current.clientWidth, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' });
  return (
    <div className="flex flex-col gap-4">
      <div
        ref={strip}
        onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth))}
        className="-mx-4 flex snap-x snap-mandatory overflow-x-auto bg-paper [scrollbar-width:none] sm:mx-0 sm:rounded-2xl"
      >
        {images.map((image, i) => (
          <div key={image.id} className="aspect-[4/5] w-full shrink-0 snap-center">
            {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
            <img src={image.url} width={image.width} height={image.height} alt={i ? `${name}, ${photoLabel} ${i + 1}` : name} fetchPriority={i ? undefined : 'high'} loading={i ? 'lazy' : undefined} className="size-full object-cover" />
          </div>
        ))}
      </div>
      {images.length > 1 && (
        <div className="flex gap-2.5 overflow-x-auto p-1 [scrollbar-width:none]">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              aria-label={`${photoLabel} ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => go(i)}
              className={`size-17 shrink-0 overflow-hidden rounded-xl transition-[box-shadow,opacity] duration-200 ${i === index ? 'shadow-[0_0_0_2px_#fff,0_0_0_4px_var(--color-ink)]' : 'opacity-65 hover:opacity-100'}`}
            >
              {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
              <img src={image.thumbUrl} alt="" className="size-full object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
