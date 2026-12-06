# Research: In-app rating

## R1 Who decides eligibility
- **Decision**: the API (`GET /api/user/rating-prompt` → `{ eligible, latest }`). The client adds only display rules:
  the route blocklist, the moment, and the cross-tab guard.
- **Rationale**: the same answer on every device and later in the mobile app; the counts (practice sessions, takes)
  are already on the server; the client can't be tricked into asking too often.
- **Alternatives**: client-only rules in `localStorage` (per device, can't see other devices' answers); a field on
  `GET /api/user` (couples the session read to a feature, and is stale after a dismissal).

## R2 When the card appears
- **Superseded 2026-12-06**: the card asks after every saved take (on the take's details page, about 1.5 s after the studio lands
  there) until the person has rated once; browsing never asks. R3 still holds; R4 was dropped (see gaps G-R1).
- **Decision**: the eligibility request runs once per page load, after `requestIdleCallback` (or 2 s). If the answer
  is eligible, the card appears on the next *moment*:
  - right away, on a library page (`/app/scripts`, `/app/recordings`, `/app/settings` index), at least 4 s after
    navigation
  - after `logPractice` reports a run, when the person comes back to a library page
- **Rationale**: matches "a good moment" without interrupting reading (constitution V).
- **Alternatives**: a timer anywhere in the studio (could land on the reader); only after practice (too rare for new
  people who mostly write).

## R3 "Asked" is reported when shown
- **Decision**: `ratings.asked()` is called when the card is actually rendered, not when eligibility is read.
- **Rationale**: someone who is eligible but never opens the library shouldn't have their 3-hour window used up.

## R4 Two tabs
- **Decision**: once the card is answered or dismissed, `sessionStorage['tilw:rating:handled']` is set and a
  `storage` event tells other tabs to hide the card. The server's 3-hour window covers new page loads.
- **Alternatives**: BroadcastChannel (not needed for this one flag).

## R5 Card placement and size
- **Decision**: fixed, `inset-block-end: 24px; inset-inline-end: 24px`, `inline-size: 384px`. Under 480 px:
  `inset-inline: 16px`, full width. z-index `--tilw-z-banner`, so it sits under dialogs (z-top) but above content. It
  moves up when the toast stack or the offline banner is showing (`--rating-offset`). It's not a dialog: no focus
  trap or scrim, and Esc closes it only while focus is inside it.
- **Rationale**: design A; calm; doesn't block the list.

## R6 Stars control
- **Decision**: a native `<input type="radio">` group, visually hidden, with SVG star labels. Arrow keys come free,
  the order mirrors in RTL, and each label reads "4 of 5, Very good". Hovering previews the fill. The fill is
  `--tilw-action-primary` and the outline `--tilw-border-strong`.
- **Alternatives**: buttons with `role="radio"` (needs its own roving tabindex).

## R7 After sending
- **Decision**: the thanks state lasts until it is closed, or 8 s with no interaction. Scores 4–5 show "Install the
  app" when `usePwaInstall().canInstall` (or iOS and not installed: it shows the existing iOS hint). The rating
  invalidates `qk.rating.prompt`.

## R8 Menu entry
- **Decision**: "Rate Tilw" in `ProfileMenu` and a row in Settings → Account call `useRatingPrompt().open('menu')`.
  That reads `latest` from the same query, prefills the card, and skips eligibility. It is hidden when the
  `ratings.prompt` flag is off (FR-013: the switch covers the whole feature).

## R9 Admin permission
- **Decision**: a new section `feedback` in `ADMIN_SECTIONS`. `view` means read ratings; there are no edit actions
  yet. It shows in the permission matrix. The API answers every section: the super admin has it, and other admins get
  it only when granted (it is left out of the API's default grant, so existing admins don't see reviews without a
  decision).
- **Alternatives**: reuse `users` (owner chose a separate section).

## R10 Admin page shape
- **Decision**: `/admin/feedback` has:
  - a period picker (`useAdminPeriod`)
  - a stat row: average to 1 decimal, people, ratings, share with a review
  - a split bar of scores 1–5
  - ratings by day as a bar chart
  - a paged table: date, person (link), stars, review (clamped to 2 lines, expands), source · via
  - filters in the address: `score`, `via`, `withReview`
- **Rationale**: reuses the analytics page's parts, so no new chart code.

## R11 Flag
- **Decision**: the flag key is `ratings.prompt`, read with `usePublicSettings().flag('ratings.prompt')`. It is off
  unless the flag exists and is on, because a new prompt should be switched on on purpose. It's created by the API
  migration (off) and switched on in Console → Settings.
