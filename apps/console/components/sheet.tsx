'use client';

import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { useT } from '@/lib/i18n';

/** A panel that slides over the page from the right, and leaves the page where it was. */
export function Sheet({ label, onClose, tools, children }: { label: string; onClose: () => void; /** Beside the close button. */ tools?: ReactNode; children: ReactNode }) {
  const t = useT();
  const box = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = box.current;
    dialog?.showModal();
    // The page behind must not scroll along.
    const old = document.documentElement.style.overflow;
    document.documentElement.style.overflow = 'hidden';
    return () => {
      document.documentElement.style.overflow = old;
      dialog?.close();
    };
  }, []);
  return (
    <dialog
      ref={box}
      aria-label={label}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => e.target === box.current && onClose()}
      className="sheet fixed inset-y-3 left-auto right-3 m-0 h-auto max-h-none w-[min(42rem,calc(100vw-1.5rem))] max-w-none overflow-hidden rounded-[28px] bg-paper p-0 text-ink"
    >
      <div className="flex h-full flex-col">
        <div className="flex h-16 shrink-0 items-center gap-2 px-4">
          {tools}
          <button type="button" onClick={onClose} aria-label={t('Close')} className="ml-auto grid size-9 place-items-center rounded-full bg-field-strong text-slate transition-colors hover:text-ink"><X aria-hidden size={18} strokeWidth={2.2} /></button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-6">{children}</div>
      </div>
    </dialog>
  );
}
