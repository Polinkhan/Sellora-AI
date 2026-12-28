'use client';

import { useT } from '@/lib/i18n';
import { Button } from './ui';

/** Comes up from the bottom as soon as something on the page is changed. Lives inside the form it saves. */
export function SaveBar({ show, busy, onUndo }: { show: boolean; busy: boolean; onUndo: () => void }) {
  const t = useT();
  if (!show) return null;
  return (
    <div className="glass float fixed inset-x-3 bottom-24 z-20 mx-auto flex w-fit animate-in items-center gap-2 rounded-full p-2 pl-6 md:bottom-6 md:left-[256px]">
      <p className="mr-4 text-[15px] font-medium">{t('Not saved yet')}</p>
      <Button kind="secondary" disabled={busy} onClick={onUndo}>{t('Undo')}</Button>
      <Button type="submit" disabled={busy}>{busy ? t('Saving…') : t('Save')}</Button>
    </div>
  );
}
