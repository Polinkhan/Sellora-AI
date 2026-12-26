'use client';

import { useState } from 'react';
import type { Product } from '@/lib/api';

export function Gallery({ images, name, photoLabel }: { images: Product['images']; name: string; photoLabel: string }) {
  const [index, setIndex] = useState(0);
  const main = images[index];
  if (!main) return <div className="flex aspect-square items-center justify-center rounded-2xl bg-brand-tint text-8xl font-bold text-brand/20">{name[0]}</div>;
  return (
    <div className="flex flex-col gap-3">
      <div className="aspect-square overflow-hidden rounded-2xl bg-paper">
        {/* eslint-disable-next-line @next/next/no-img-element -- already resized by the API */}
        <img src={main.url} width={main.width} height={main.height} alt={name} fetchPriority="high" className="size-full object-contain" />
      </div>
      {images.length > 1 && (
        <div className="flex gap-2 overflow-x-auto p-1">
          {images.map((image, i) => (
            <button
              key={image.id}
              type="button"
              aria-label={`${photoLabel} ${i + 1}`}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
              className={`size-[72px] shrink-0 overflow-hidden rounded-xl border-2 transition-colors ${i === index ? 'border-brand' : 'border-transparent'}`}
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
