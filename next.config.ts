import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  distDir: process.env.NEXT_DIST_DIR || '.next',
  output: process.env.NEXT_STANDALONE === 'true' ? 'standalone' : undefined,
  reactStrictMode: true,
  images: {
    unoptimized: true,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
    ],
  },
  async redirects() {
    const canonicalProductPath =
      '/articles/sm-b08p-robot-petrin-florence-7l-2000w-9632';

    return [
      {
        source: '/articles/sm-b08pr-robot-petrin-florence-7l-2000w-rouge-9632',
        destination: canonicalProductPath,
        permanent: true,
      },
      {
        source: '/articles/sm-b08pg-robot-petrin-florence-7l-2000w-gris-9633',
        destination: canonicalProductPath,
        permanent: true,
      },
    ];
  },
  webpack: (config, { dev }) => {
    if (dev) {
      config.watchOptions = {
        poll: 800,
        aggregateTimeout: 300,
      };
    }
    return config;
  },
};

export default nextConfig;
