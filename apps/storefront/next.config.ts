import type { NextConfig } from 'next';

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@sellora/shared'],
  output: 'standalone',
};

export default config;
