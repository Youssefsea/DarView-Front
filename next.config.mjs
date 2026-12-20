const demo = process.env.NEXT_PUBLIC_DEMO === '1';

// Proxy API and upload requests through the frontend origin. This keeps the
// httpOnly refresh cookie first-party; calling the backend's separate
// vercel.app origin directly makes it a third-party cookie that browsers may
// drop on reload, logging the user out.
const backendOrigin = (
  process.env.BACKEND_ORIGIN ||
  process.env.NEXT_PUBLIC_API_ORIGIN ||
  'https://darview-backend-fixed.vercel.app'
)
  .replace(/\/$/, '')
  .replace(/\/api\/v1$/, '');

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  // Demo build only: fully static site (no server), optional sub-path hosting.
  ...(demo
    ? {
        output: 'export',
        trailingSlash: true,
        basePath: process.env.NEXT_PUBLIC_BASE_PATH || '',
      }
    : {
        async rewrites() {
          return [
            {
              source: '/api/:path*',
              destination: `${backendOrigin}/api/:path*`,
            },
            {
              source: '/uploads/:path*',
              destination: `${backendOrigin}/uploads/:path*`,
            },
          ];
        },
      }),
};
export default nextConfig;
