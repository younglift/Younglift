// "We got your application" email. Sent to the applicant's SIGN-IN email (never to an address from the request),
// only for their own application, only while it's fresh and pending, and once (idempotency key).
import { NextResponse, type NextRequest } from 'next/server';
import { applicationReceived } from '@/lib/email/templates';
import { sendEmail } from '@/lib/email/send';
import { isSameSiteJson, userClient } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isSameSiteJson(req)) return NextResponse.json({ ok: false }, { status: 400 });
  const sb = userClient(req);
  if (!sb) return NextResponse.json({ ok: false, reason: 'no_supabase' }, { status: 503 });
  const { data: { user } } = await sb.auth.getUser();
  if (!user?.email) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false }, { status: 400 });
  // RLS: an applicant reads only their own applications
  const { data: app } = await sb.from('maker_applications').select('id, user_id, name, status, created_at').eq('id', id).maybeSingle();
  if (!app || app.user_id !== user.id || app.status !== 'pending' || Date.now() - new Date(app.created_at).getTime() > 30 * 60e3) {
    return NextResponse.json({ ok: false }, { status: 404 });
  }
  const first = String(app.name).trim().split(/\s+/)[0] || 'there';
  const r = await sendEmail(user.email, applicationReceived({ name: first }), `app-received/${app.id}`);
  return NextResponse.json({ ok: r.ok }, { status: r.ok ? 200 : 502 });
}
