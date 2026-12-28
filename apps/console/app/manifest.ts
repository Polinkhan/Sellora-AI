import type { MetadataRoute } from 'next';

/** Lets sellers put the console on the first screen of their phone, where it opens like an app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Sellora AI',
    short_name: 'Sellora AI',
    start_url: '/dashboard',
    display: 'standalone',
    background_color: '#f5f5f7',
    theme_color: '#f5f5f7',
    icons: [
      { src: '/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icon-mask.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Orders', url: '/orders' },
      { name: 'Add an order', url: '/orders/new' },
      { name: 'Inbox', url: '/inbox' },
    ],
  };
}
