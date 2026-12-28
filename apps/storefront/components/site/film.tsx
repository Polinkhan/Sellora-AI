'use client';

import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import air from '@/app/site/media/air.webp';

/** The saree in the wind. A still photo on phones, on slow or metered connections, and for people who asked for less motion. */
export function Film({ pause, play, className = '' }: { pause: string; play: string; className?: string }) {
  const video = useRef<HTMLVideoElement>(null);
  const [film, setFilm] = useState('');
  const [running, setRunning] = useState(false);

  useEffect(() => {
    const saving = (navigator as Navigator & { connection?: { saveData?: boolean } }).connection?.saveData;
    if (saving || !matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches) return;
    setFilm(new URL('../../app/site/media/saree.mp4', import.meta.url).toString());
  }, []);

  // Nobody pays for a film that scrolled away.
  useEffect(() => {
    const el = video.current;
    if (!el) return;
    const seen = new IntersectionObserver(([entry]) => {
      if (!entry!.isIntersecting) el.pause();
      else if (el.dataset.stopped !== 'yes') void el.play().catch(() => undefined);
    });
    seen.observe(el);
    return () => seen.disconnect();
  }, [film]);

  return (
    <>
      <div aria-hidden className={`pointer-events-none mix-blend-multiply ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- already the right size */}
        <img src={air.src} width={air.width} height={air.height} alt="" fetchPriority="high" className={`w-full ${running ? 'opacity-0' : ''}`} />
        {film && (
          <video ref={video} src={film} muted loop playsInline autoPlay preload="auto" onPlaying={() => setRunning(true)} className={`absolute inset-0 size-full ${running ? '' : 'opacity-0'}`} />
        )}
      </div>
      {film && <Stop video={video} pause={pause} play={play} />}
    </>
  );
}

function Stop({ video, pause, play }: { video: React.RefObject<HTMLVideoElement | null>; pause: string; play: string }) {
  const [stopped, setStopped] = useState(false);
  return (
    <button
      type="button"
      aria-label={stopped ? play : pause}
      onClick={() => {
        const el = video.current;
        if (!el) return;
        el.dataset.stopped = stopped ? 'no' : 'yes';
        if (stopped) void el.play();
        else el.pause();
        setStopped(!stopped);
      }}
      className="absolute bottom-5 left-5 z-10 hidden size-9 place-items-center rounded-full bg-field text-slate transition-colors hover:bg-field-strong hover:text-ink lg:grid"
    >
      {stopped ? <Play aria-hidden size={15} fill="currentColor" strokeWidth={0} /> : <Pause aria-hidden size={15} fill="currentColor" strokeWidth={0} />}
    </button>
  );
}
