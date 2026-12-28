import type { Metadata } from 'next';

export const metadata: Metadata = { icons: { icon: { url: '/icon.svg', type: 'image/svg+xml' } } };

export default function ShopLayout({ children }: { children: React.ReactNode }) {
  return children;
}
