// SERVER ONLY. Supabase clients for route handlers.
// - userClient(req): acts as the signed-in person (their cookie session), so every rule (RLS) applies to them.
// - adminAuth(): the secret key, only to look up a user's sign-in email. Never used to read or write app data here.
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import type { NextRequest } from 'next/server';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

export function userClient(req: NextRequest) {
  if (typeof window !== 'undefined') throw new Error('server only');
  if (!URL || !KEY) return null;
  return createServerClient(URL, KEY, { cookies: { getAll: () => req.cookies.getAll(), setAll: () => { /* read-only here */ } } });
}

/** The sign-in email of a user (not an address typed into a form). */
export async function signInEmail(userId: string): Promise<string | null> {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!URL || !secret) return null;
  const sb = createClient(URL, secret, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await sb.auth.admin.getUserById(userId);
  return error ? null : data.user?.email ?? null;
}

/** Same-site JSON POST only (blocks form posts from other sites). */
export function isSameSiteJson(req: NextRequest) {
  const ct = req.headers.get('content-type') ?? '';
  const origin = req.headers.get('origin');
  return ct.includes('application/json') && (!origin || origin === new globalThis.URL(req.url).origin);
}
