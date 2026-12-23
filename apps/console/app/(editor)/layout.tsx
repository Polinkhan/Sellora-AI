import type { ReactNode } from 'react';
import { ShopProvider } from '@/lib/shop';

/** The page editor uses the whole window, so it has no console menu. */
export default function EditorLayout({ children }: { children: ReactNode }) {
  return <ShopProvider>{children}</ShopProvider>;
}
