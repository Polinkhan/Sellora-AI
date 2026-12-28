'use client';

import { useCallback, useEffect, useState } from 'react';

export type Theme = 'auto' | 'light' | 'dark';
const KEY = 'sellora-theme';

/** Runs before the first paint, so a dark screen never flashes white. */
export const THEME_SCRIPT = `(function(){try{var t=localStorage.getItem('${KEY}');if(t==='dark'||(t!=='light'&&matchMedia('(prefers-color-scheme: dark)').matches))document.documentElement.dataset.theme='dark'}catch(e){}})()`;

const dark = () => window.matchMedia('(prefers-color-scheme: dark)');
const paint = (theme: Theme) => {
  document.documentElement.dataset.theme = theme === 'dark' || (theme === 'auto' && dark().matches) ? 'dark' : 'light';
};

/** Light, dark, or whatever the computer or phone is set to. */
export function useTheme(): [Theme, (theme: Theme) => void] {
  const [theme, set] = useState<Theme>('auto');
  useEffect(() => {
    const saved = localStorage.getItem(KEY);
    if (saved === 'light' || saved === 'dark') set(saved);
  }, []);
  useEffect(() => {
    if (theme !== 'auto') return;
    const follow = () => {
      if (!localStorage.getItem(KEY)) paint('auto');
    };
    dark().addEventListener('change', follow);
    return () => dark().removeEventListener('change', follow);
  }, [theme]);
  const choose = useCallback((next: Theme) => {
    if (next === 'auto') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, next);
    set(next);
    paint(next);
  }, []);
  return [theme, choose];
}
