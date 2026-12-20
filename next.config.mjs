const demo = process.env.NEXT_PUBLIC_DEMO === '1';
/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: { unoptimized: true },
  // Demo build only: fully static site (no server), optional sub-path hosting.
  ...(demo ? { output: 'export', trailingSlash: true, basePath: process.env.NEXT_PUBLIC_BASE_PATH || '' } : {}),
};
export default nextConfig;
