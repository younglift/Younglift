// C2 email look (Y2, decided 2026-12-07; same as supabase/templates/code.html): base #665e58, white logo,
// one dark glass card, cream text, cream pill button with a 3px #b8912f edge. Email-safe: tables, inline styles,
// PNG/JPG only, no web fonts (Rock Salt falls back to a script font in mail apps).
// Every piece of text that comes from data goes through esc().

export const SITE = 'https://www.upliftmakers.com';
export const REPLY_TO = 'info@makerslift.com';

const C = {
  base: '#665e58', card: '#3b302a', cardBorder: '#8a817b', ink: '#fffaed', mute: '#e8e2d6', faint: '#d9d2c6',
  line: '#5a4e46', accent: '#f3d27a', pill: '#fffaed', pillInk: '#2a1a10', pillEdge: '#b8912f',
};
const UI = "Inter,Helvetica,Arial,sans-serif";
const HAND = "'Rock Salt','Segoe Script','Bradley Hand',cursive";

export const esc = (s: unknown) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
/** Absolute URL for images and links (mail apps can't resolve /img/...). Only our own site or https links. */
export const abs = (u: string) => (/^https:\/\//.test(u) ? u : `${SITE}${u.startsWith('/') ? '' : '/'}${u}`);

export function formatEUR(cents: number) {
  const whole = cents % 100 === 0;
  return `${(cents / 100).toLocaleString('lt-LT', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).replace(/\s/g, ' ')}€`;
}
export const formatEURExact = (cents: number) => `${(cents / 100).toLocaleString('lt-LT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).replace(/\s/g, ' ')}€`;
/** "Tue 15 Dec" in Vilnius time (the server runs in UTC). */
export function day(iso: string) {
  const d = new Date(iso);
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Vilnius', ...o }).format(d);
  return `${f({ weekday: 'short' })} ${f({ day: 'numeric' })} ${f({ month: 'short' })}`;
}

// ---------- building blocks ----------

export const title = (t: string) => `<div style="font-family:${HAND};font-size:24px;line-height:1.35;margin:0 0 10px;color:${C.ink};">${esc(t)}</div>`;
export const lead = (t: string) => `<div style="font-family:${UI};font-size:15px;line-height:1.55;color:${C.mute};margin:0 0 18px;">${esc(t)}</div>`;
export const small = (t: string) => `<div style="font-family:${UI};font-size:13px;line-height:1.5;color:${C.mute};margin:12px 0 0;">${esc(t)}</div>`;
export const label = (t: string) => `<div style="font-family:${UI};font-size:12px;font-weight:600;letter-spacing:.2px;color:${C.faint};margin:0 0 6px;">${esc(t)}</div>`;
export const divider = () => `<div style="height:1px;background:${C.line};margin:20px 0;line-height:1px;font-size:1px;">&nbsp;</div>`;

/** Primary action: the cream pill (48px tall, 3px gold edge). */
export function button(text: string, href: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:6px 0 0;"><tr><td style="background:${C.pill};border-radius:999px;border-bottom:3px solid ${C.pillEdge};">
  <a href="${esc(abs(href))}" style="display:inline-block;padding:14px 26px;font-family:${UI};font-size:15px;font-weight:600;line-height:20px;color:${C.pillInk};text-decoration:none;">${esc(text)}</a></td></tr></table>`;
}
export const link = (text: string, href: string) => `<a href="${esc(abs(href))}" style="color:${C.accent};">${esc(text)}</a>`;

/** One piece: photo, title, size, quantity, price. */
export function pieceRow(p: { title: string; imageUrl?: string; variant?: Record<string, string>; qty: number; priceCents: number }) {
  const meta = [...Object.entries(p.variant ?? {}).map(([k, v]) => `${k} ${v}`), p.qty > 1 ? `× ${p.qty}` : ''].filter(Boolean).join(' · ');
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:0 0 12px;"><tr>
  <td width="64" valign="top" style="padding:0 14px 0 0;">${p.imageUrl ? `<img src="${esc(abs(p.imageUrl))}" width="64" height="64" alt="" style="display:block;width:64px;height:64px;object-fit:cover;border-radius:14px;border:0;">` : ''}</td>
  <td valign="top" style="font-family:${UI};color:${C.ink};font-size:15px;line-height:1.4;">
    <div style="font-weight:600;">${esc(p.title)}</div>${meta ? `<div style="font-size:13px;color:${C.mute};margin-top:2px;">${esc(meta)}</div>` : ''}
  </td>
  <td valign="top" align="right" style="font-family:${UI};color:${C.ink};font-size:15px;white-space:nowrap;padding-left:10px;">${esc(formatEUR(p.priceCents * p.qty))}</td>
</tr></table>`;
}

/** Label / value rows (totals, delivery). The last row can be bold. */
export function rows(list: [string, string][], boldLast = false) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${list.map(([k, v], i) => {
    const b = boldLast && i === list.length - 1;
    return `<tr><td style="font-family:${UI};font-size:${b ? 16 : 14}px;font-weight:${b ? 700 : 400};color:${b ? C.ink : C.mute};padding:3px 0;">${esc(k)}</td><td align="right" style="font-family:${UI};font-size:${b ? 16 : 14}px;font-weight:${b ? 700 : 400};color:${C.ink};padding:3px 0;">${esc(v)}</td></tr>`;
  }).join('')}</table>`;
}

/** Paid → Packing → On the way → Delivered (0..3). */
export function steps(at: 0 | 1 | 2 | 3) {
  const names = ['Paid', 'Packing', 'On the way', 'Delivered'];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 6px;"><tr>${names.map((n, i) => `
  <td width="25%" valign="top" style="padding:0 ${i < 3 ? 4 : 0}px 0 0;">
    <div style="height:4px;border-radius:4px;background:${i <= at ? C.accent : C.line};line-height:4px;font-size:1px;">&nbsp;</div>
    <div style="font-family:${UI};font-size:11px;line-height:1.3;color:${i <= at ? C.ink : C.faint};margin-top:6px;${i === at ? 'font-weight:600;' : ''}">${n}</div>
  </td>`).join('')}</tr></table>`;
}

/** The maker's own words (thank-you note, gift note): handwritten feel, quoted. */
export const note = (text: string, who?: string) => `<div style="border-left:3px solid ${C.accent};padding:2px 0 2px 14px;margin:4px 0 0;font-family:${UI};font-size:15px;line-height:1.55;color:${C.ink};font-style:italic;">“${esc(text)}”${who ? `<div style="font-style:normal;font-family:${HAND};font-size:14px;color:${C.mute};margin-top:6px;">${esc(who)}</div>` : ''}</div>`;

/** A card section inside the main card (one per maker in an order). */
export const section = (inner: string) => `<div style="background:#33291f;border:1px solid ${C.line};border-radius:20px;padding:18px 18px 16px;margin:0 0 14px;">${inner}</div>`;

// ---------- the whole email ----------

export type Email = { subject: string; preheader: string; html: string; text: string };

/** Wraps content in the Y2 frame. `text` is the plain-text version (spam filters and some mail apps need it). */
export function frame(o: { subject: string; preheader: string; body: string; text: string; why: string }): Email {
  o = { ...o, subject: o.subject.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 200) };
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(o.subject)}</title></head>
<body style="margin:0;padding:0;background:${C.base};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${C.base};">
<tr><td align="center" style="padding:32px 12px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
    <tr><td align="center" style="padding:0 0 24px;"><a href="${SITE}"><img src="${SITE}/email/uplift-logo-white.png" width="29" height="36" alt="uplift community" style="display:block;border:0;"></a></td></tr>
    <tr><td style="background:${C.card};border:1px solid ${C.cardBorder};border-radius:28px;padding:32px 24px 28px;font-family:${UI};color:${C.ink};">
${o.body}
    </td></tr>
    <tr><td align="center" style="padding:20px 8px 0;font-family:${UI};font-size:13px;line-height:1.6;color:${C.mute};">Questions? Just reply to this email or write to <a href="mailto:${REPLY_TO}" style="color:${C.accent};">${REPLY_TO}</a>.</td></tr>
    <tr><td align="center" style="padding:20px 8px 0;font-family:${UI};font-size:12px;line-height:1.6;color:${C.faint};">${esc(o.why)}<br>Uplift · handmade, straight from the maker · <a href="${SITE}" style="color:${C.accent};">upliftmakers.com</a><br>Justinas Zaščižinskas, individual activity no. 1509766, Vilnius, Lithuania · <a href="${SITE}/privacy" style="color:${C.faint};">Privacy</a></td></tr>
  </table>
</td></tr></table>
</body></html>`;
  const text = `${o.text.trim()}\n\nQuestions? Reply to this email or write to ${REPLY_TO}.\n\n${o.why}\nUplift · ${SITE}\nJustinas Zaščižinskas, individual activity no. 1509766, Vilnius, Lithuania`;
  return { subject: o.subject, preheader: o.preheader, html, text };
}
