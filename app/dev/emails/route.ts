// List of email previews (C2). Not on the live site.
import { SAMPLES } from '@/lib/email/samples';

export const dynamic = 'force-dynamic';

export function GET() {
  if (process.env.VERCEL_ENV === 'production') return new Response('Not found', { status: 404 });
  const items = Object.entries(SAMPLES).map(([k, s]) => { const e = s.make(); return `<li><a href="/dev/emails/${k}">${s.who}: ${s.name}</a><br><small>${e.subject.replace(/</g, '&lt;')} · <a href="/dev/emails/${k}?format=text">text</a> · <a href="/dev/emails/${k}?send=1">send test to info@makerslift.com</a></small></li>`; }).join('');
  return new Response(`<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Uplift emails</title><body style="font:15px/1.6 system-ui;padding:16px;background:#665e58;color:#fffaed"><h1 style="font-size:20px">Uplift emails (C2 draft)</h1><ul>${items}</ul><style>a{color:#f3d27a}li{margin:0 0 12px}</style></body>`, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-Robots-Tag': 'noindex' } });
}
