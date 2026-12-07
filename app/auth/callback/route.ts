import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

/** Google / Apple come back here with ?code=…; we swap it for a session cookie and send them where they were. */
export async function GET(req: NextRequest) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const n = url.searchParams.get('next') ?? '/';
  const next = n.startsWith('/') && !n.startsWith('//') && !n.startsWith('/join') ? n : '/';
  const res = NextResponse.redirect(new URL(next, url.origin));
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!code || !key || !base) return NextResponse.redirect(new URL('/join?error=1', url.origin));
  const sb = createServerClient(base, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => list.forEach(({ name, value, options }) => res.cookies.set(name, value, options)),
    },
  });
  const { error } = await sb.auth.exchangeCodeForSession(code);
  return error ? NextResponse.redirect(new URL('/join?error=1', url.origin)) : res;
}
