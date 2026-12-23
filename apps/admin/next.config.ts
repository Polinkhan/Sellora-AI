import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@sellora/shared', '@sellora/ui'],
  output: 'standalone',
};

export default config;
