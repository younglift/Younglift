# Discover v3 + the new rules (decided by Matas, 2026-11-25)

**Read this first before touching Discover, any photo screen, any button, icon or nav.** It replaces the old Discover in `HANDOFF-07.md` (3 sideways panels with the big glass card). Everything here is also in `docs/ai/FIXES.md` (P6.10, P7, P8, P9) as tasks, and in `docs/ai/QUALITY.md` as standing rules. If something here and an older doc disagree, this file wins.

Trumpai (LT): telefone vienas kūrinys per visą ekraną ir siaura juosta apačioje. Šonu brauki giliau į kūrėją (kūriniai → istorija → apie), žemyn rodo kitą kūrėją. Kompe vienas kūrinys didelėje nuotraukoje, viskas kita kortelėje dešinėje. Produktas visada saugioje zonoje, viskas tiksliai centre, ikonos tik SVG.

---

## 1. Phone Discover (390×844)

| Pieces | Details (tap title) | Story (swipe ←) | About (swipe ←) |
|---|---|---|---|
| ![](screens/png/03-discover-v3-pieces.jpg) | ![](screens/png/03-discover-v3-details.jpg) | ![](screens/png/03-discover-v3-story.jpg) | ![](screens/png/03-discover-v3-about.jpg) |

Spec (clickable): `screens/03-discover-v3.dc.html`. References use the real Rock Salt font.

> **Since FIXES 13.3 / 13.4 / 13.8 / 13.9 (2026-11-30) the phone For you screen is: tabs "Product · <Name>'s shop" at the top, one piece full screen, maker row ("Inez · Follow"), photo dots, the bar, the nav. Sideways = Product → <Name>'s shop (two panels, no Story panel). No sticker, no thumbs, no "Next" line.** Reference: `screens/png/p13-final.jpg`. Where §1.1–1.4 below still describe the old Pieces · Story · About screen, this note and FIXES P13 win.

> **Since FIXES P14 (2026-11-30, reference `screens/png/p14-graphite.jpg`): photo squares instead of dots, under the maker row (48×48, radius 10, gap 6; selected = 2px butter ring, others 85%; more than 4 photos = 3 + a darkened "+N" square that opens all photos full screen). Swipe sideways = through the piece's photos (200ms cross-fade, the squares follow), and after the last photo on to <Name>'s shop; one-photo pieces go straight to the shop. On the last photo the shop's edge peeks 22px at the right. Tapping the big photo does nothing. Chrome around the photo is graphite (`--u-graphite*` tokens: nav, shades, bag circle, round buttons, the shop page); the piece bar stays the warm brown glass.**

### 1.1 The logic: the more interested you are, the deeper you go

1. **Pieces** (what you land on): one piece full screen, sticker, the bar (title, price, Add to bag), 4 more of her pieces, "↓ Next: Mara · 1 of 1 pottery".
2. **Details** (tap the title): photo, title + price, Add to bag + save, facts (materials, size, ships, returns), "Made by Inez". Product only, nothing about her story here.
3. **Story** (swipe ← from Pieces): the maker's video, one quote.
4. **About** (swipe ← again): under the fixed maker row (avatar, name, Follow, same as on the other panels): Message (full width), 3 stats, all pieces grid, a review, "Up next" card. No second avatar/name/Follow (FIXES 12.3).

Tab names are neutral since FIXES 12.4 (2026-11-26): not every maker is a woman. Copy uses the maker's name, never she/her; `pronoun(m)` in `lib/format.ts` for the rare sentence that needs one.

### 1.2 Gestures (every gesture always means the same thing)

| Gesture | Does |
|---|---|
| Swipe **up / down** | next / previous piece (FIXES 13.2: one piece per screen, makers mixed: never the same maker twice in a row, at most 2 of one maker in any 8 while there are enough makers). Snap, one per swipe (`scroll-snap-stop: always`). |
| Swipe **sideways** | Product → <Name>'s shop (FIXES 13.4; was Pieces → Story → About). Snap per panel. For you is a root tab, so there is no clash with iOS edge-swipe-back. |
| **Swipe sideways on the piece** (FIXES 14.1, replaces 13.8's taps) | next / previous photo of this piece (200ms cross-fade, the squares follow); after the last photo the next swipe is the native snap to <Name>'s shop, swiping back returns to the last photo. Before the last photo the panel is `touch-action: pan-y`, so the swipe changes the photo, never half a page. |
| **Tap** a photo square | that photo (cross-fade). Tapping the big photo does nothing. |
| ~~**Tap** a small piece~~ | removed with FIXES 13.3/13.8: the thumbs are gone, the dots are this piece's photos. |
| **Tap** the title | Details slides up full height. ✕, Back, edge-swipe and swipe-down close it and return to the exact same piece and photo. |
| **Tap** avatar / name | jump to <Name>'s shop. |
| **Tap** For you (was Discover, FIXES 13.1) in the bottom nav while on it | back to the first maker, on Pieces (smooth; reduced motion: jump). From another page it just opens Discover (FIXES 12.2). |
| **Add to bag** | never moves you anywhere. Button → "In your bag ✓", bag count pops. (Flip, a closed "TikTok for shopping" app, lost users by auto-scrolling after taps. Don't.) |

**Sideways must feel like one continuous screen, not a new page (2026-11-25 17:00, FIXES P10.1):**
- Tabs, the maker row (avatar, name, Follow) and the nav are **one fixed layer** above the panels. They never move during a sideways swipe; only the content under them moves. One copy of them per maker, not one per panel.
- The tab underline follows the finger live: its x and width are interpolated from `scrollLeft / panelWidth` on every scroll frame, not set when the snap ends.
- ~~Parallax + darkening (P10.1)~~ **removed 2026-11-26 (FIXES 12.1)**: on iOS Safari the JS parallax ran out of step with the native scroll and the leaving photo stuttered. Now both panels and their photos move as one solid sheet; nothing touches the panel images while you swipe (no JS transform, no overlay, no shadow; images have no `filter`/`mask`/`transform`). A subtle effect may come back only as CSS scroll-driven animation behind `@supports`.
- Snap stays native CSS (`scroll-snap-type: x mandatory`, `scroll-snap-stop: always`) so momentum feels like iOS. The only thing moved from JS per frame is the tab underline.
- **P11.2 (22:30): it must always land on a panel.** Matas: "you can stop it in the middle, it moves only as far as your finger, laggy". Whatever was added for P10.1 must not take over the scroll: no JS writing `scrollLeft`/`transform` on the scroller while the finger is down, no `scroll-snap-type: none` or `proximity`. Release anywhere → it finishes the move to the nearest panel (or the next one if the flick went that way). No panel may ever rest half on screen.

Patterns are borrowed, not invented: TikTok/Reels (up = next), Instagram Stories / Tinder (tap to browse), Depop/Vinted ("more from this seller" right next to the item), NN/g bottom-sheet guidance (sheets short, ✕ + back close them, never stack).

### 1.3 No hint texts, use motion

- No "Swipe ← …" labels anywhere.
- First visit only (FIXES 13.3 / 13.8), one after the other, a finger stops them at once: 1.2s after For you opens the feed nudges up 48px and back (edge of the next piece shows); 2.4s the second photo of the first piece shows for 0.6s. The old sideways bounce is gone (two hints are enough; FIXES 13.3 names only the nudge). Reduced motion: none.
- Tabs at the top ("Product · <Name>'s shop", Inter 13, **centred** like TikTok, active = 600 weight + 2px butter underline) show where you are.

### 1.4 Layout (one 16px grid; nothing may be off it)

- Side margin **16px** for every element: tabs, maker row, sticker, bar, thumbs, next line, details page, profile panel.
- Top: one row 48 high with the tabs (centred) and the bag (right). Nothing else at the top.
- Bottom, from the bottom (FIXES 14.1): nav 0–50 (full-width bar, FIXES 13.10) → 12 → bar 64 high → 8 → photo squares 48 high (none for one photo; the maker row stays where it is) → 8 → maker row 44 high (story-ring avatar 36 = 44 with the ring, FIXES 13.7; tap avatar = her video full screen, tap name = her shop; name Rock Salt 16 "· Follow" Inter 700 13 butter, "City · Category" 12 under; Following = cream 70%). Shades: `--u-shade-top` 96px, `--u-shade-bottom` 46% of the screen.
- ~~**Thumbs:**~~ (removed on phone For you with FIXES 13.3 / 13.8; kept here for desktop "More from"): 4 exactly equal tiles, 8px gaps, row edges = bar edges. Selected = 2px butter ring drawn **inside** the tile (image scales to 90%), so no tile looks bigger or shifted.
- **Bar ("the bubble"):** glass (`.g`), radius 22, height 64, padding 8 8 8 16. Line 1: title in Inter 600 16 (FIXES 13.5: piece titles are never Rock Salt), **always the full title, never an ellipsis**. Line 2: "68€ · Details ›" (price 600 14px, rest 12px). Right: Add to bag, 46px, cream with the hard bottom edge.
- **Title length:** Studio "Add piece" title field has a hard limit of **20 characters** with a live counter ("19/20"). Shorten longer titles in the data.
- **<Name>’s shop panel (FIXES 13.6, reference `p13-all-works.jpg`):** 400px video on top, muted and looping while the panel is shown, captions from her words line by line + 3px progress, “Tap for sound” pill (SVG muted speaker) under the bag. Tap the video or pill = full screen with sound, growing out of the 400px box (300ms ease-out, same second); ✕ / swipe down / Back shrink it back. No video = cover photo, no pill. Under it: ring avatar 56, name Rock Salt 22, City · Category, rating on its own line, round Message 40, Follow 40; tagline (max 80); works 2 columns, 4:5 radius 14; tap a work = it opens on the Product panel. Reduced motion / data saver: no autoplay, play button. Player: `components/u/Story.tsx`.
- Sticker (**off on For you since FIXES 13.3**, code kept): right 16, top 128, 104px wide, rotated 6°. Shadow `drop-shadow(0 2px 6px rgb(0 0 0 / .25))` on the **wrapper**, never on the `<img>` (iPhone Safari clips a filter on an img to the img's box, which made the cut-off dark rectangles). Same rule for every sticker on the site.
- **End of the feed** ("You've met everyone for now", P10.4): layout stays as built; only the title gets `line-height: 1.15` so the second line ("now") sits close under the first.
- Details page: photo 420px, padding 16, title Inter 600 22 + price 20/600, Add to bag 48 + save 48, fact rows 14px with a 1px line.

### 1.5 Product safe zone

![](screens/png/03-discover-v3-safe-zone.jpg)

- The product must never sit under the bar/thumbs (bottom) or the tabs/maker row (top).
- Tokens in `app/globals.css`: `--u-safe-top:56px`, `--u-safe-bottom:242px`, 16px sides → zone x 16–374, y 56–602 on 390×844 (FIXES 14.1: only the tabs at the top; bottom stack nav 50 → 12 → bar 64 → 8 → squares 48 → 8 → maker row 44, zone ends 8px above the maker row).
- **Changed again 2026-11-25 22:30 (Matas, FIXES P11.1). This is the rule now; P10.2 is cancelled.** The photo is **full screen, never shrunk, never framed by a blur**, exactly like the reference above. The product lands in the safe zone because the photo itself is made for the screen: every piece has a **tall 9:16 hero** (`public/img/tall/<name>.jpg`, same photo with more background above and below) for the phone and a **wide 4:3 hero** (`public/img/wide/<name>.jpg`) for the desktop.
- Phone placement (no blur layer at all): `object-fit: cover; position:absolute; left:0; width:100%; top: calc(var(--u-safe-top) - var(--u-safe-bottom)); height: calc(100% + var(--u-safe-bottom) - var(--u-safe-top))`. That puts the photo centre at the centre of the safe zone (y 343 on 390×844) on every screen height, with photo above and below to fill the whole screen.
- Studio later (Supabase): when a maker uploads a photo, the server makes the tall and wide versions (AI outpaint, same as these) and shows them for approval with the safe-zone frame. Until then the mock uses the files from `scripts/fetch-hero-photos.mjs`. Pieces without a tall/wide hero use the normal photo with the same placement.
- Any future screen with UI over a product photo follows the same rule. If you move an overlay, recompute the tokens so the zone ends 8px before it.

---

## 2. Desktop Discover (≥ 820px)

![](screens/png/desktop-Discover.jpg)

Spec: `screens/desktop/03-discover.dc.html`.

- Left: **one big photo of the current piece only**, cover, radius `--u-r-card`. Nothing over it except one sticker, ← → buttons and dots for **this piece's photos**.
- Right: 400px glass card: maker row (avatar 52, name Rock Salt 22, city · category · rating, Follow) → title (Inter 600 26) + price → meta → Add to bag + save → "Watch Inez at work" video row ("Story · 0:24") → "More from Inez" (4 thumbs; click = becomes the big piece) + "Profile →" → "Next maker · Ceramics / Mara · Scroll ↓" pinned at the bottom.
- Wheel / ↓ = next piece (FIXES 13.2, same mixed order as the phone). ← → keys = this piece's photos.
- **Changed 2026-11-25 22:34 (Matas, FIXES P11.3): one maker per scroll on desktop too.** Not free scrolling like a shop: a wheel flick, trackpad swipe, ↓ or PageDown moves exactly one maker, and the page always stops with one maker filling the screen. This replaces Justinas's free scrolling from P7 (Matas asked for it; tell Justinas).
- Desktop photo: the wide 4:3 hero, `object-fit: cover`, centred. The piece is never cut by the frame (Matas's screenshot: the granny bag was cropped top and bottom).
- **Removed on desktop:** the 3-panel sideways strip (piece → video → profile) and the glass card floating over the photo. Note: commit 567a6bd (11:37) sped up the old 3-step arrows; that strip goes away with P7.

---

## 3. Rules for the whole site (also in `docs/ai/QUALITY.md` 2.1)

### 3.1 Everything optically centred (±1px, `node scripts/qa.mjs` checks it)
- Icons are SVG from one `components/u/Icon.tsx` (24×24 viewBox, drawn centred). Never text characters as icons: no `✕ × › ‹ → ← ↓ ↑ ▲ ▶ ★ ☆ ✓ +` as the content of a button, chip or circle. Arrows inside running text ("Profile →") may stay text.
- Indicators (active dot, badge, count) are `position:absolute`, so they never push a label off centre. The bag count badge sits at the circle's top-right corner.
- **Bottom nav (FIXES 13.10, Matas option A, replaces the 13.1 pill):** full-width bar flush to the bottom edge like TikTok, no radius, 50 high + `env(safe-area-inset-bottom)`, solid dark `--u-nav-bg` (~96%) with a 1px `--u-nav-line` top hairline (cream 8%). Three items **For you · Search · Profile** spread across the width (`space-around`): icon 24 + label Inter 600 10px, gap 3. Same bar on every phone page. Active = cream + filled icon, others cream 60% (`--u-ink-60`). No dot. **Bag** is a 40px glass circle top right (bag icon 22, butter count badge 16, hidden at 0); on For you it sits on the tab row. Following, Saved and orders live in Profile (`/account`); Search = the old Explore page. Desktop header: For you · Search · Profile + search field, Sell, Messages and the bag on the right.
- Rows of labels in a pill (bottom nav, tabs, segmented controls) use `justify-content:space-evenly` on the labels' own widths: same space before the first label, between labels and after the last. Tap area grows with `::after`, not `min-width`.
- Single-line labels in fixed-height controls use `line-height:1`.

### 3.2 Photos
- Every product photo ≥ 1200px wide, 4:5, the product itself first. New Higgsfield set: branch `matas/new-photos`, FIXES P8.
- One badge per frame (one sticker; no chip repeating it).

### 3.3 Before you say "done"
Follow `docs/ai/QUALITY.md`: `node scripts/qa.mjs` with 0 FAIL, your screenshots next to the references above, use it by hand at 390×844 **and in iPhone Safari** (toolbar shown and hidden) and at 1440×900, fix and repeat.

## 4. Order of work
P6–P12 are done (P12, 2026-11-26: no parallax on the sideways swipe, one header on About, Discover tab = back to top, neutral copy; waits for Matas's iPhone test). One PR per part, QUALITY loop each time, tick the boxes in FIXES.md.

- 2026-12-29 (Justinas, site audit): desktop For you stays one maker per flick, but a new flick or wheel notch after a 160 ms pause can interrupt the 600 ms move. The same gesture's trackpad momentum is still locked.
