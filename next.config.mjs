/** @type {import('next').NextConfig} */
const nextConfig = {
  // FIXES 15.3: optimized photos (components/u/Img.tsx) are cached for 31 days, so each size is made once.
  images: { minimumCacheTTL: 2678400 },
};

export default nextConfig;
