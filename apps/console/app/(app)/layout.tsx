import type { ReactNode } from 'react';
import { Shell } from '@/components/shell';
import { ShopProvider } from '@/lib/shop';

export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <ShopProvider>
      <Shell>{children}</Shell>
    </ShopProvider>
  );
}
