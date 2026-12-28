import type { NextConfig } from 'next';

const CONSOLE = process.env.NEXT_PUBLIC_CONSOLE_URL ?? 'http://localhost:3000';
/** Who may show a page in a frame. */
const frames = (source: string, who: string) => ({
  source,
  headers: [
    { key: 'Content-Security-Policy', value: `frame-ancestors ${who}; object-src 'none'; base-uri 'self'` },
    { key: 'X-Content-Type-Options', value: 'nosniff' },
    { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
    ...(process.env.NODE_ENV === 'production' ? [{ key: 'Strict-Transport-Security', value: 'max-age=31536000' }] : []),
  ],
});

const config: NextConfig = {
  reactStrictMode: true,
  devIndicators: false,
  transpilePackages: ['@sellora/shared', '@sellora/ui'],
  output: 'standalone',
  poweredByHeader: false,
  // The page editor shows /preview, and the landing page shows /example.
  headers: async () => [frames('/preview', CONSOLE), frames('/example/:path*', "'self'"), frames('/((?!preview$|example/).*)', "'none'")],
};

export default config;
