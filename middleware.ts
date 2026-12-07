import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/** Keeps the sign-in session fresh (Supabase cookies). Does nothing when the keys aren't set (local demo mode). */
export async function middleware(req: NextRequest) {
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  let res = NextResponse.next({ request: req });
  if (!base || !key) return res;
  const sb = createServerClient(base, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  await sb.auth.getUser();
  return res;
}

export const config = {
  // Pages only: skip static files, images and the Next internals.
  matcher: ['/((?!_next/static|_next/image|img/|brand/|stickers/|fonts/|favicon|manifest|.*\\.(?:png|jpg|jpeg|webp|svg|ico|mp4|woff2?)$).*)'],
};
