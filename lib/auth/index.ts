'use client';
// Sign-in (C1, decided 2026-12-07): one account for buyers and makers, no password.
// Email + 6-digit code (Supabase email OTP), Google when NEXT_PUBLIC_AUTH_GOOGLE=1, Apple later.
// Without Supabase keys (local dev, QA) it runs in demo mode: any email, code 123456, kept in localStorage.
import { useEffect, useState } from 'react';
import type { User as SbUser } from '@supabase/supabase-js';
import { hasSupabase, supabase } from './supabase';

export type AuthUser = { id: string; email: string; firstName?: string; notifyDrops?: boolean; createdAt?: string };
export type AuthState = { ready: boolean; user: AuthUser | null };

export const CODE_LENGTH = 6;
export const RESEND_SECONDS = 60;
export const DEMO_CODE = '123456';
export const demoMode = !hasSupabase;
export const googleOn = process.env.NEXT_PUBLIC_AUTH_GOOGLE === '1' && hasSupabase;
export const appleOn = process.env.NEXT_PUBLIC_AUTH_APPLE === '1' && hasSupabase;

const DEMO_KEY = 'uplift-demo-auth';
let state: AuthState = { ready: false, user: null };
const listeners = new Set<(s: AuthState) => void>();
const set = (s: AuthState) => { state = s; listeners.forEach((f) => f(s)); };

/** Name from our Name step, else the first word of the name Google gives (full_name / name). */
const firstNameOf = (m: Record<string, unknown> | undefined) => {
  const own = typeof m?.first_name === 'string' ? m.first_name.trim() : '';
  if (own) return own;
  const g = [m?.full_name, m?.name, m?.given_name].find((x): x is string => typeof x === 'string' && !!x.trim());
  return g ? g.trim().split(/\s+/)[0].slice(0, 40) : undefined;
};
const fromSb = (u: SbUser | null | undefined): AuthUser | null =>
  u ? { id: u.id, email: u.email ?? '', firstName: firstNameOf(u.user_metadata), notifyDrops: !!u.user_metadata?.notify_drops, createdAt: u.created_at } : null;
const readDemo = (): AuthUser | null => { try { const v = localStorage.getItem(DEMO_KEY); return v ? JSON.parse(v) : null; } catch { return null; } };
const writeDemo = (u: AuthUser | null) => { try { if (u) localStorage.setItem(DEMO_KEY, JSON.stringify(u)); else localStorage.removeItem(DEMO_KEY); } catch { /* private mode */ } };

let started = false;
function start() {
  if (started || typeof window === 'undefined') return;
  started = true;
  const p = supabase();
  if (!p) { set({ ready: true, user: readDemo() }); return; }
  p.then((sb) => {
    sb.auth.getSession().then(({ data }) => set({ ready: true, user: fromSb(data.session?.user) }));
    sb.auth.onAuthStateChange((_e, session) => set({ ready: true, user: fromSb(session?.user) }));
  }).catch(() => set({ ready: true, user: null }));
}

/** Who is signed in. `ready` is false until the session is known (avoid flashing the sign-in screen). */
export function useAuth(): AuthState {
  const [s, setS] = useState<AuthState>(state);
  useEffect(() => { start(); setS(state); listeners.add(setS); return () => { listeners.delete(setS); }; }, []);
  return s;
}
export const currentUser = () => state.user;
/** Outside React (the data layer): called now and on every change. Starts the auth listener. Returns unsubscribe. */
export function onAuth(fn: (s: AuthState) => void): () => void {
  listeners.add(fn); start(); fn(state);
  return () => { listeners.delete(fn); };
}

export type SendResult = { ok: true } | { ok: false; reason: 'email' | 'wait' | 'network'; seconds?: number };
export async function sendCode(email: string): Promise<SendResult> {
  const e = email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e)) return { ok: false, reason: 'email' };
  const sb = await supabase();
  if (!sb) return { ok: true };
  const { error } = await sb.auth.signInWithOtp({ email: e, options: { shouldCreateUser: true } });
  if (!error) return { ok: true };
  const sec = /(\d+)\s*seconds?/i.exec(error.message)?.[1];
  if (error.status === 429 || sec) return { ok: false, reason: 'wait', seconds: sec ? Number(sec) : RESEND_SECONDS };
  if (/email/i.test(error.message) && error.status === 400) return { ok: false, reason: 'email' };
  return { ok: false, reason: 'network' };
}

export type VerifyResult = { ok: true; isNew: boolean; user: AuthUser } | { ok: false; reason: 'wrong' | 'network' };
export async function verifyCode(email: string, code: string): Promise<VerifyResult> {
  const e = email.trim().toLowerCase();
  const sb = await supabase();
  if (!sb) {
    if (code !== DEMO_CODE) return { ok: false, reason: 'wrong' };
    const prev = readDemo();
    const user: AuthUser = prev && prev.email === e ? prev : { id: `demo-${e}`, email: e };
    writeDemo(user); set({ ready: true, user });
    return { ok: true, isNew: !user.firstName, user };
  }
  const { data, error } = await sb.auth.verifyOtp({ email: e, token: code, type: 'email' });
  if (error || !data.user) return { ok: false, reason: error && error.status && error.status >= 500 ? 'network' : 'wrong' };
  const user = fromSb(data.user)!;
  set({ ready: true, user });
  return { ok: true, isNew: !user.firstName, user };
}

export async function saveProfile(p: { firstName: string; notifyDrops: boolean }): Promise<boolean> {
  const firstName = p.firstName.trim().slice(0, 40);
  if (!firstName || !state.user) return false;
  const sb = await supabase();
  if (!sb) { const user = { ...state.user, firstName, notifyDrops: p.notifyDrops }; writeDemo(user); set({ ready: true, user }); return true; }
  const { data, error } = await sb.auth.updateUser({ data: { first_name: firstName, notify_drops: p.notifyDrops } });
  if (error) return false;
  set({ ready: true, user: fromSb(data.user) });
  return true;
}

export async function signInWith(provider: 'google' | 'apple', next: string) {
  const sb = await supabase();
  if (!sb) return;
  await sb.auth.signInWithOAuth({ provider, options: { redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(next)}` } });
}

export async function signOut() {
  const sb = await supabase();
  if (sb) await sb.auth.signOut({ scope: 'local' }); else writeDemo(null);   // this device only, like any shop
  set({ ready: true, user: null });
}
