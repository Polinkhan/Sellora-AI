'use client';

import { pageSpecSchema, type PageSpec } from '@sellora/shared';
import { useEffect, useRef, useState } from 'react';
import { Sections, type PageData } from './sections';
import { ShopFrame } from './shop-frame';

const CONSOLE = process.env.NEXT_PUBLIC_CONSOLE_URL ?? 'http://localhost:3000';

type Message = { type: 'sellora:preview'; spec: unknown; data: PageData; focus: string | null };

/** Draws the unpublished page the editor sends. Accepts messages from the console only. */
export function Preview() {
  const [page, setPage] = useState<{ spec: PageSpec; data: PageData; focus: string | null } | null>(null);
  const focused = useRef<string | null>(null);

  useEffect(() => {
    function receive(e: MessageEvent<Message>) {
      if (e.origin !== CONSOLE || e.source !== window.parent || e.data?.type !== 'sellora:preview') return;
      const spec = pageSpecSchema.safeParse(e.data.spec);
      if (spec.success) setPage({ spec: spec.data, data: e.data.data, focus: e.data.focus });
    }
    window.addEventListener('message', receive);
    if (window.parent !== window) window.parent.postMessage({ type: 'sellora:preview-ready' }, CONSOLE);
    return () => window.removeEventListener('message', receive);
  }, []);

  // Bring a section into view when the seller opens it, not on every keystroke.
  useEffect(() => {
    if (!page || page.focus === focused.current) return;
    const section = [...document.querySelectorAll('[data-section]')].find((el) => el.getAttribute('data-section') === page.focus);
    // A new section has nothing to show until its first field is filled in.
    if (!section && page.focus) return;
    focused.current = page.focus;
    section?.scrollIntoView({ block: 'start' });
  }, [page]);

  if (!page) return null;
  return (
    <div
      data-preview
      onSubmitCapture={(e) => {
        e.preventDefault();
        e.stopPropagation();
      }}
      onClickCapture={(e) => {
        const target = (e.target as HTMLElement).closest('a, [data-live-only]');
        if (!target || target.getAttribute('href')?.startsWith('#')) return;
        e.preventDefault();
        e.stopPropagation();
      }}
    >
      <ShopFrame shop={page.data.shop} theme={page.spec.theme} preview>
        <Sections spec={page.spec} data={page.data} />
      </ShopFrame>
    </div>
  );
}
