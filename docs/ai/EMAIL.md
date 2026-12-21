# Emails (C2, approved by Justinas 2026-12-08)

Look: Y2 (same as the sign-in code email, `supabase/templates/code.html`). Code: `lib/email/`.
- `layout.ts`: the frame and blocks (card, pill button, steps bar, piece row, totals). Email-safe HTML: tables,
  inline styles, PNG/JPG only. Colours are written out here because mail apps don't support CSS variables; keep
  them in step with the `--u-*` tokens in `app/globals.css`.
- `templates.ts`: orderConfirmed (one email per checkout, one card per maker), orderShipped, orderDelivered
  (review ask), makerNewOrder, applicationReceived, applicationApproved. Every email has a plain-text version.
- `send.ts`: `sendEmail(to, email, idempotencyKey)` through Resend's API. **Server only.** No public endpoint
  sends email to an address from a request: each email is sent by the server code of its event.
- Sender `Uplift <hello@send.upliftmakers.com>`, replies go to info@makerslift.com.
- `RESEND_API_KEY` (sending-only key "Uplift Vercel") is set in Vercel on Production and Preview since 2026-12-21.
- Footer has the operator's details (needed for commercial email) and a Privacy link.

Preview: `/dev/emails` on local and preview links (404 on the live site). `?format=text` shows the text version,
`?send=1` sends a test to info@makerslift.com only (needs `RESEND_API_KEY` on Preview).
Tests: `bash scripts/test-emails.sh` (escaping, no `javascript:` links, no line breaks in subjects).

## Wired to events
- applicationReceived: `/api/applications/received`, right after a shop is sent (phase 2, live 2026-12-21).
- applicationApproved: `/api/admin/approve`, when info@makerslift.com approves a shop in /admin (phase 2, live).
Both go to the maker's sign-in address. Order emails wait for real orders:
- orderConfirmed / makerNewOrder: phase 4, from the Stripe webhook (payment succeeded), idempotency key = payment group.
- orderShipped: phase 4, when the maker marks it shipped (server action). orderDelivered: from the carrier's tracking
  or a day after "delivered".
