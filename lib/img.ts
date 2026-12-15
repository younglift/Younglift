// Small copies made by scripts/optimize-images.cjs (FIXES 1.4).
const local = (u: string) => /^\/img\/[^/]+\.(jpe?g|png)$/i.test(u);
/** 320px copy for thumbs and avatars (≤ 96px on screen). */
export const thumb = (u: string) => (local(u) ? u.replace('/img/', '/img/t/').replace(/\.(png|jpeg)$/i, '.jpg') : u);
/** 64px copy for the blurred screen background. */
export const washSrc = (u: string) => (local(u) ? u.replace('/img/', '/img/w/').replace(/\.(png|jpeg)$/i, '.jpg') : u);

// FIXES 15.3: our own photos go through Next's image optimizer (WebP, right width). Widths must be in Next's default
// deviceSizes/imageSizes. Uploads (other hosts) stay as they are.
const SMALL = [128, 256, 384, 640];
const LARGE = [640, 828, 1080, 1200];
export const optimized = (u: string) => /^\/img\/.+\.(jpe?g|png)$/i.test(u);
const via = (u: string, w: number) => `/_next/image?url=${encodeURIComponent(u)}&w=${w}&q=75`;
export const srcSetOf = (u: string, small?: boolean) => {
  const ws = small ? SMALL : LARGE;
  return { src: via(u, small ? 384 : 1080), srcSet: ws.map((w) => `${via(u, w)} ${w}w`).join(', ') };
};
