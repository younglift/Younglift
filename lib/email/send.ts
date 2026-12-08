// Sends one email through Resend's API. SERVER ONLY: import it from route handlers, server actions or webhooks,
// never from a client component (the key must never reach the browser). There is deliberately no public
// "send any email" endpoint: each email is sent by the server code of the event it belongs to
// (Stripe webhook → order emails, admin approve → applicationApproved, …), to an address the server looked up itself.
// Env: RESEND_API_KEY (Vercel, secret, sending-only key). Without it nothing is sent and the call says so.
import type { Email } from './layout';
import { REPLY_TO } from './layout';

export const FROM = 'Uplift <hello@send.upliftmakers.com>';

export type SendResult = { ok: true; id: string } | { ok: false; reason: 'no_key' | 'bad_address' | 'error'; detail?: string };

const EMAIL_RE = /^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]{2,}$/;

/** `key` makes a retry of the same event safe: Resend sends it once (e.g. `order-confirmed/g-123`). */
export async function sendEmail(to: string, email: Email, key?: string): Promise<SendResult> {
  if (typeof window !== 'undefined') throw new Error('sendEmail is server-only');
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return { ok: false, reason: 'no_key' };
  const addr = to.trim().toLowerCase();
  if (!EMAIL_RE.test(addr) || addr.length > 254) return { ok: false, reason: 'bad_address' };
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json', ...(key ? { 'Idempotency-Key': key.slice(0, 256) } : {}) },
      body: JSON.stringify({ from: FROM, to: [addr], reply_to: REPLY_TO, subject: email.subject, html: email.html, text: email.text }),
      cache: 'no-store',
    });
    const body = await res.json().catch(() => ({}));
    if (!res.ok) return { ok: false, reason: 'error', detail: `${res.status} ${body?.message ?? ''}`.trim() };
    return { ok: true, id: String(body.id ?? '') };
  } catch (e) {
    return { ok: false, reason: 'error', detail: e instanceof Error ? e.message : String(e) };
  }
}
