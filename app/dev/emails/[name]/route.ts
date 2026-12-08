// Email preview: /dev/emails/<name> (html) or ?format=text. Not on the live site (404 there): previews and local only.
import { SAMPLES } from '@/lib/email/samples';
import { sendEmail } from '@/lib/email/send';

/** Test sends go only to our own inbox, never to an address from the request. */
const TEST_TO = 'info@makerslift.com';

export const dynamic = 'force-dynamic';
const off = () => process.env.VERCEL_ENV === 'production';

export async function GET(req: Request, { params }: { params: { name: string } }) {
  const s = SAMPLES[params.name];
  if (off() || !s) return new Response('Not found', { status: 404 });
  const e = s.make();
  const q = new URL(req.url).searchParams;
  if (q.get('send') === '1') {
    const r = await sendEmail(TEST_TO, { ...e, subject: `[TEST] ${e.subject}` });
    return new Response(r.ok ? `Sent to ${TEST_TO} (id ${r.id})` : `Not sent: ${r.reason}${'detail' in r && r.detail ? ` (${r.detail})` : ''}`, { status: r.ok ? 200 : 503, headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' } });
  }
  const text = q.get('format') === 'text';
  return new Response(text ? `Subject: ${e.subject}\nPreview: ${e.preheader}\n\n${e.text}` : e.html, {
    headers: { 'Content-Type': `${text ? 'text/plain' : 'text/html'}; charset=utf-8`, 'X-Robots-Tag': 'noindex', 'Cache-Control': 'no-store' },
  });
}
