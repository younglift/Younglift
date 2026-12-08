# Sign-in setup (updated 2026-12-07)

No secrets in this file: the repo is public. Keys live only in Vercel and Supabase.

## Email code (live everywhere)
- Supabase email OTP, 6 digits, works 10 minutes. Template: `supabase/templates/code.html`.
- Sent through Resend SMTP from `hello@send.upliftmakers.com`.
- Without Supabase keys (local dev, QA) the app runs in demo mode: any email, code `123456`.

## Google (live everywhere since 2026-12-07)
- Google Cloud project `uplift-517015`, owned by the Workspace account info@makerslift.com.
- OAuth client "Uplift web": redirect `https://kswrznfrcajvugmubaom.supabase.co/auth/v1/callback`.
- Supabase → Auth → Providers → Google: enabled with that client.
- Google app status: **In production** (basic scopes email + profile, no logo, so no Google review needed).
  Branding: home https://www.upliftmakers.com, /privacy, /terms. Adding a logo there would trigger a review.
- Vercel: `NEXT_PUBLIC_AUTH_GOOGLE=1` on Preview and Production.
- Google's screen says "to continue to kswrznfrcajvugmubaom.supabase.co" until we pay for a
  Supabase custom domain (e.g. auth.upliftmakers.com).

## Legal pages
- `/privacy` and `/terms` (`?lang=lt` for Lithuanian), text in `lib/legal.ts`.
- Update them before payments, delivery addresses or analytics go live. IV number: `OPERATOR.ivNumber`.

## Apple
Postponed (needs the paid Apple developer account). Flag: `NEXT_PUBLIC_AUTH_APPLE=1`.

## Buyer data in Supabase (phase 1, 2026-12-08)
- Tables (own rows only, RLS): `profiles` (taste + prefs), `follows`, `saves`, `boards`, `board_items`, `bag_items`.
  Schema: `supabase/migrations/0001_init.sql` (applied 2026-11-12) + `0002_buyer_data.sql` (applied 2026-12-08).
  0002 dropped the buyer tables' foreign keys to the old seed catalog; phase 2 adds them back with the real catalog.
- App: `lib/data/sync.ts` loads the account's data into the data layer on sign-in and sends every change
  (diff in `lib/data/personal.ts`, unit tests: `node --experimental-strip-types --test scripts/test-personal.mts`).
  Data calls wait until the account's data has loaded (max 6 s). Unsent changes stay on the device per account
  (`uplift-acct-v1-<user id>`) and are merged three-way next time; the copy is removed on sign-out once all is saved.
- Signed-out visitors on the live site have no follows/saves/boards/bag. Demo mode (no keys) is unchanged.
- Still demo for everyone until later phases: catalog, messages, orders, holds.
