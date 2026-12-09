import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // Las pruebas e2e usan su propia carpeta para convivir con 'npm run dev'.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  output: 'standalone',
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      '*.css': {
        loaders: ['@tailwindcss/turbopack'],
        as: '*.css',
      },
    },
  },
};

export default nextConfig;
