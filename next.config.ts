import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const nextConfig: NextConfig = {
  // Enable standalone output for Docker deployment
  output: 'standalone',
  // Image optimization with remote patterns
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'images.lottenfurniture.com',
      },
      // Kept temporarily for existing DB rows until Supabase records are migrated and r2.dev is disabled
      {
        protocol: 'https',
        hostname: 'pub-ce9098702cc5447ab9a26a9e41c7bf1a.r2.dev',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
    formats: ['image/avif', 'image/webp'],
    qualities: [75, 90],
  },
  // Turbopack config - empty to disable error
  turbopack: {},
  experimental: {
    agentUpgrade: 'security',
  },
  // Disable static generation for error pages (Next.js 15 + React 19 bug workaround)
  // Using generateStaticParams returning empty array on error pages
};

export default withNextIntl(nextConfig);
