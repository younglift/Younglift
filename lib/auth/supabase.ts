'use client';
import type { SupabaseClient } from '@supabase/supabase-js';

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when the Supabase keys are set (Vercel). Without them (local dev, QA) sign-in runs in demo mode. */
export const hasSupabase = !!(URL && KEY);

let client: Promise<SupabaseClient> | null = null;
/** One browser client for the whole app, loaded after the page (its ~80 kB stay out of every first load).
 *  Session lives in cookies (@supabase/ssr), refreshed by middleware.ts. */
export function supabase(): Promise<SupabaseClient> | null {
  if (!hasSupabase) return null;
  if (!client) client = import('@supabase/ssr').then(({ createBrowserClient }) => createBrowserClient(URL!, KEY!));
  return client;
}
