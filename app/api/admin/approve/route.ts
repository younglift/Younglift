// Admin approves an application: the database checks the admin role (approve_application), then the applicant
// gets "You're in" at their sign-in email. Sent once per application (idempotency key).
import { NextResponse, type NextRequest } from 'next/server';
import { applicationApproved } from '@/lib/email/templates';
import { sendEmail } from '@/lib/email/send';
import { isSameSiteJson, signInEmail, userClient } from '@/lib/server/supabase';

export const dynamic = 'force-dynamic';

export async function POST(req: NextRequest) {
  if (!isSameSiteJson(req)) return NextResponse.json({ ok: false }, { status: 400 });
  const sb = userClient(req);
  if (!sb) return NextResponse.json({ ok: false, reason: 'no_supabase' }, { status: 503 });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return NextResponse.json({ ok: false }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const id = typeof body?.id === 'string' ? body.id : '';
  if (!/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ ok: false }, { status: 400 });

  const { data: makerId, error } = await sb.rpc('approve_application', { app: id });
  if (error) return NextResponse.json({ ok: false, reason: error.code === '42501' ? 'not_admin' : 'error' }, { status: error.code === '42501' ? 403 : 500 });
  if (!makerId) return NextResponse.json({ ok: false, reason: 'not_pending' }, { status: 409 });

  const { data: app } = await sb.from('maker_applications').select('user_id, name').eq('id', id).maybeSingle();
  let emailed = false;
  if (app) {
    const to = await signInEmail(app.user_id);
    const first = String(app.name).trim().split(/\s+/)[0] || 'there';
    if (to) emailed = (await sendEmail(to, applicationApproved({ name: first }), `app-approved/${id}`)).ok;
  }
  return NextResponse.json({ ok: true, makerId, emailed });
}
