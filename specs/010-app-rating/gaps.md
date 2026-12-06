# Gaps: 010 In-app rating (web)

Design source: the canvas artifact "Tilw · In-app rating — 3 design samples", artboard **A · Corner card**
(https://claude.ai/artifact/FyXfDPht8aV7rhhE7rU7tq). No Figma frames for this feature (owner's decision, 2026-12-06).

## Deviations from the plan

| # | Where | Plan said | Built | Why |
|---|---|---|---|---|
| G-R0 | spec FR-001/FR-002, research R2 | ask on library visits within time windows (1 day, 3 h, 3 days, 3 dismissals) | ask after every saved take until the person has rated once; eligible = flag on and never rated (API and mock) | Owner's decision, 2026-12-06. |
| G-R1 | research R4 | `sessionStorage['tilw:rating:handled']` + `storage` event | dropped | Only the tab that saved the take asks, and a rating stops it for good, so there is nothing to keep in step. |
| G-R2 | T013 | eligibility read through `qk.rating.prompt` (vue-query) | a small controller in `useRatingPrompt.ts` (`createRatingPrompt`) reads it after each saved take; `qk.rating.prompt` is defined but unused | The record session (outside the studio layout) must reach the same state (`ratingAfterTake()`); a plain controller is also unit-tested without Nuxt. |
| G-R3 | T031 | admin copy in `i18n/locales/*` | `i18n/admin/*.json` | Console strings live in the lazy admin files. |
| G-R4 | T029 | rail icon `mail` | `star-outline` | `mail` is already used by Invitations in the same group. |
| G-R5 | T002 | version from `package.json` | added `"version": "1.0.0"` to `package.json` | The file had no version. |
| G-R6 | R2 | — | leaving a library page hides an unanswered prompt card (without a dismissal) | Keeps it off the reader when someone opens a script with the card still up. |
| G-R7 | design A | card fill `#f7f2e9`, Send `#955239` | `--tilw-surface-white`, `UiButton` primary (`--tilw-action-solid`) | Tokens only; same colours in light, correct in dark. |
| G-R8 | phone | 16 px from the bottom | above the studio's bottom tab bar (≤ 760 px: +76 px) | The tab bar sits where the card would be. |
