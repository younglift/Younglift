'use client';
import { useState } from 'react';
import { thumb, optimized, srcSetOf } from '@/lib/img';

type Props = React.ImgHTMLAttributes<HTMLImageElement> & { src: string; small?: boolean; eager?: boolean };
/** Every photo goes through this: lazy by default. Our own photos (/img/…) come through the image optimizer as WebP in
 *  the width the screen needs (FIXES 15.3); `small` = thumbs/avatars (default sizes 120px, pass `sizes` for grid tiles).
 *  If the optimized copy fails it falls back to the original file. */
export default function Img({ src, small, eager, alt = '', sizes, ...rest }: Props) {
  const [orig, setOrig] = useState(false);
  const opt = !orig && optimized(src);
  const s = opt ? srcSetOf(src, small) : null;
  const plain = small && !orig ? thumb(src) : src;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={s ? s.src : plain} srcSet={s ? s.srcSet : undefined} sizes={s ? sizes ?? (small ? '120px' : '100vw') : sizes}
    alt={alt} loading={eager ? 'eager' : 'lazy'} decoding="async" {...(eager ? { fetchPriority: 'high' as const } : {})}
    onError={!orig ? () => setOrig(true) : undefined} {...rest} />;
}
