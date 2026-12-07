# Sign-in setup (updated 2026-12-07)

No secrets in this file: the repo is public. Keys live only in Vercel and Supabase.

## Email code (live everywhere)
- Supabase email OTP, 6 digits, works 10 minutes. Template: `supabase/templates/code.html`.
- Sent through Resend SMTP from `hello@send.upliftmakers.com`.
- Without Supabase keys (local dev, QA) the app runs in demo mode: any email, code `123456`.

## Google (Preview only for now)
- Google Cloud project `uplift-517015`, owned by the Workspace account info@makerslift.com.
- OAuth client "Uplift web": redirect `https://kswrznfrcajvugmubaom.supabase.co/auth/v1/callback`.
- Supabase → Auth → Providers → Google: enabled with that client.
- The Google app is in **Testing**: only listed test users can sign in (Audience page, max 100).
  Test users now: info@makerslift.com, justinaszas@gmail.com. Add Matas there to let him test.
- Vercel: `NEXT_PUBLIC_AUTH_GOOGLE=1` is set for **Preview only**, so the public site doesn't show
  a button most people can't use yet.

## Before Google goes public
1. Privacy policy and Terms pages (C4) with the company details.
2. Google Cloud → Branding: home page, privacy and terms links, authorized domain upliftmakers.com.
3. Audience → Publish app. Basic scopes (email, profile) need no Google review.
4. Vercel: add `NEXT_PUBLIC_AUTH_GOOGLE=1` to Production and redeploy.
- Note: Google's screen says "to continue to kswrznfrcajvugmubaom.supabase.co" until we pay for a
  Supabase custom domain (e.g. auth.upliftmakers.com).

## Apple
Postponed (needs the paid Apple developer account). Flag: `NEXT_PUBLIC_AUTH_APPLE=1`.
