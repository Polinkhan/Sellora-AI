'use client';

import type { ReactNode } from 'react';

/** A shop page to look at: links and forms do nothing. Links within the page still work. */
export function NoLinks({ children }: { children: ReactNode }) {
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
      {children}
    </div>
  );
}
