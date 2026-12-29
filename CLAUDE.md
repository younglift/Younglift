# Uplift marketplace

Marketplace for handmade makers (jewellery, ceramics, crochet and more). Two founders work in this repo: Justinas and Matas.

## Current state (updated 2026-11-24)
- The app is built on design 07: buyer and maker journeys, phone and desktop (breakpoint 820px). Screens spec: `docs/design/screens/`, handoff: `docs/design/HANDOFF-07.md`. `prototype/` is history only.
- UI gets data only from `@/lib/data`. `lib/data/mock.ts` is the rules engine (15-minute holds on one-of-a-kind pieces, stickers computed from data, one order per maker, reviews only after delivery, private listings after custom requests). Types: `lib/types.ts`.
- Live in Supabase (2026-12-21): sign-in (email code, Google), the signed-in buyer's own data (follows, saves, boards, bag, taste, prefs, profile photo; `lib/data/sync.ts`), and the catalog, Studio and shop applications (Studio v2: shop created hidden at application, admin approves, Go live needs payouts; `lib/data/catalog.ts`, migrations `supabase/migrations/0001`–`0010`). Without Supabase env vars everything runs as the browser-only demo.
- Live in Supabase (2026-12-29): messages (`lib/data/chat.ts`, migration `0010`; realtime, read markers, private `chat` bucket).
- Not connected yet: orders, holds and custom requests (mock; a request is also sent as a real message), Stripe (payouts, so new makers can't Go live yet). Emails need `RESEND_API_KEY` in Vercel. `/admin` is only for info@makerslift.com.
- Routes: buyer `/`, `/welcome`, `/explore`, `/p/[id]`, `/m/[slug]`, `/m/[slug]/request`, `/saved`, `/following`, `/messages`, `/bag`, `/checkout`, `/account`; maker `/sell`, `/sell/apply`, `/studio/*`; admin `/admin`.
- Shared UI: `app/u.css` (classes `.g .gs .cta .sec .ic .chip .tg .inp …` on `--u-*` tokens) and `components/u/`.

## What is locked and what is open (updated 2026-11-12)
**LOCKED: flows and behaviour.** The 07 screens define which screens exist, what opens what, the order of steps, and how things move (vertical feed, swipe sideways through a maker: piece → her video → her profile, taste setup, bag bought per maker with "Pay for all", checkout, Studio). Both founders approved these on 2026-11-24. Do not change them without both founders' OK.

**OPEN: the visual look (design phase, ~3 days, led by Matas).** Colours, fonts, buttons, cards, spacing, imagery and mood are being redesigned step by step, following the buyer journey first, then the maker journey. Progress lives in `docs/design/JOURNEY.md`. Decided styles go into the tokens in `app/globals.css`, and that file is the single source of truth for the look.
- Until a step is marked decided in `docs/design/JOURNEY.md`, the current look below stays the default.
- Never hard-code colours, fonts or radii in components. Always use CSS variables from `app/globals.css`, so a redesign means changing tokens, not every screen.
- Only Matas (or Justinas with Matas's OK) decides visual changes. Don't restyle on your own initiative.

Current look: **direction 07 "Tamsus stiklas" (decided 2026-11-23, buyer journey).** Full spec: `docs/design/HANDOFF-07.md`, screens in `docs/design/screens/`, tokens `--u-*` in `app/globals.css`.
- Fonts: Rock Salt (maker names, screen titles), Inter (everything else, piece titles included: Inter 600, FIXES 13.5, 2026-11-27).
- Colours: base #665e58 under a blurred product photo, dark glass cards, cream text #fffaed, one accent butter #f3d27a. Chrome around photos (bottom nav, shades, round buttons) is graphite #141517 since 2026-11-30 (FIXES 14.3); the piece bar stays warm brown glass.
- Buttons: pills 999px, primary 48px cream with a hard 3px #b8912f bottom edge; min tap 44px.
- Logo (2026-11-16): **uplift community**, files in `public/brand/`. Use the files, never redraw it. On dark backgrounds use the white version.
- Stickers: `public/stickers/` (maker-set and Uplift-set, rules in HANDOFF-07).
- Old tokens (Anton/Archivo, ink #141414, paper #f3f2ee) stay in globals.css only until every screen is moved to `--u-*`.
- Maker journey (Studio etc.) look is still open.

## Quality: check your own work
- Before saying any UI work is done, follow `docs/ai/QUALITY.md`: run `node scripts/qa.mjs`, look at your screenshots next to the references in `docs/design/screens/png/`, use the screen by hand at 390 and 1440, fix and repeat until clean.
- Open UI problems and their fixes: `docs/ai/FIXES.md`.
- New rules from Matas (Discover v3 logic and gestures, the bar, safe zone, centring, desktop Discover): `docs/design/DISCOVER.md`. Read it before touching Discover, buttons, icons or nav.

## Working together
- Work on a branch (`git checkout -b name/feature`), open a pull request, merge to `main`.
- Every push to `main` deploys automatically on Vercel; every branch gets a preview link.
