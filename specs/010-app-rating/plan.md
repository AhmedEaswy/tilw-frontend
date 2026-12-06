# Implementation Plan: In-app rating

**Branch**: `ccr-5c3fe795-7405v4` | **Date**: 2026-12-06 | **Spec**: [spec.md](./spec.md)

**Input**: [spec.md](./spec.md); the API's half `backend/specs/010-app-rating` ([openapi.yaml](../../../backend/specs/010-app-rating/contracts/openapi.yaml)); design sample A ("Tilw · In-app rating — 3 design samples", artboard *A · Corner card*).

## Summary

Signed-in people get a corner card on the library pages asking for 1–5 stars and an optional review. The server
decides who is eligible: account at least 1 day old, real use, not asked in the last 3 hours, not rated in the last 3
days, fewer than 3 dismissals in a row, and the `ratings.prompt` flag on. "Rate Tilw" in the profile menu and
Settings → Account opens the same card at any time. Admins get a **Feedback** section (summary + list) and a
**Feedback** tab on a person's page, behind a new `feedback` admin permission.

Data goes through a new `RatingPort`, plus three `AdminPort` methods (constitution III). There is a mock adapter (with
eligibility rules matching the API's, and a `/__mock` knob) and an HTTP adapter that follows the 010 contract.
Decisions are in [research.md](./research.md); the port contract is in [contracts/ports.md](./contracts/ports.md).

## Technical Context

**Language/Version**: TypeScript 5 (strict), Vue 3.5, Nuxt 4 (unchanged)

**Primary Dependencies**: existing only (`pinia`, `@nuxtjs/i18n`, `@tanstack/vue-query` via `useResource`/`usePagedQuery`, `zod`).

**Storage**: server state. A `sessionStorage` key `tilw:rating:handled` stops a second tab from asking again in the same
session. Mock: new KV key `tilw:mock:ratings:v1`.

**Testing**:

- Vitest:
  - `rating-ports.test.ts`: the contract suite for the mock and the HTTP adapter (fake fetch)
  - `rating-prompt.test.ts`: the composable's moment rules, the route blocklist, the cross-tab guard, failure stays silent
  - mock eligibility boundaries: 1 day, 3 h, 3 days, 3 dismissals
  - the admin summary uses each person's latest rating
- Playwright (desktop, ar and en):
  - `rating.spec.ts`: prompt → rate with and without a review; Not now; the menu entry; never on the reader or record pages; a keyboard-only run; axe
  - `admin-feedback.spec.ts`: filters, open a person, Feedback tab, no-permission state
- e2e port 3150 as before.

**Target Platform**: evergreen browsers, phone to desktop (the card is full-width minus 16 px under 480 px).

**Project Type**: web application (static Nuxt), frontend repository only.

**Performance Goals**: the card's code is a lazy component (`LazyRatingCard`), so the studio's first load grows by
less than 1 KB. Eligibility is one request per page load, made after the page is idle.

**Constraints**: logical CSS only; tokens from `tokens.css` only; no new colour tokens; no third-party trackers.

**Scale/Scope**: 1 port (4 methods) + 3 admin methods; 4 new components; 1 new admin page; 1 new admin tab; ~40 strings per locale.

## Constitution Check

| Principle | Check | Status |
|---|---|---|
| I. Arabic-first, bilingual | Copy under `rating.*`, `admin.feedback.*`, `admin.nav.feedback` in both locales; the card sits at the inline-end corner; stars mirror. | Pass |
| II. Figma is the source | Design A (canvas) is the approved direction; Figma frames (card: empty, picked, sending, sent ±install; Feedback page; Feedback tab) are drawn from it before build and listed in `gaps.md`. | Pass (frames before Phase 2) |
| III. Swappable data port | `RatingPort` + `AdminPort` additions; mock + HTTP; shared contract suite; components never call `fetch`. | Pass |
| IV. Recordings never touch Tilw | Only counts of takes/practice are used for eligibility, on the server. | Pass |
| V. Calm reading surfaces | Route blocklist: the card never shows on `/app/scripts/[id]/**` (editor, rehearse, record), the floating prompter, `/remote` or `/admin/**`; it never moves focus. | Pass |
| VI. Accessible and testable | Radio group stars, labelled controls, `role="status"` thanks, AA contrast, a keyboard e2e; one e2e per story on the mock. | Pass |
| Tech constraints | No new dependencies; no trackers; privacy page updated. | Pass |

Post-design re-check: no violations; no Complexity Tracking entries.

## Project Structure

### Documentation (this feature)

```text
specs/010-app-rating/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/ports.md
├── checklists/requirements.md
└── tasks.md            # /speckit-tasks
```

### Source Code (repository root)

```text
app/
├── services/
│   ├── types.ts            # Rating, RatingInput, RatingPrompt, RatingSource, RatingVia, AdminRating, AdminRatingFilters,
│   │                       #   RatingSummary; ADMIN_SECTIONS += 'feedback'
│   ├── ports.ts            # RatingPort; AdminPort.ratings/ratingSummary/userRatings; Services.ratings
│   ├── query/keys.ts       # qk.rating.prompt, qk.admin.ratings, qk.admin.ratingSummary, qk.admin.userRatings
│   ├── http/index.ts       # rating routes; http/admin.ts admin routes
│   └── mock/ratings.ts     # eligibility rules, store, seed; mock/index.ts wires it; mock/admin.ts list + summary
├── composables/useRatingPrompt.ts   # eligibility once per load, moments, blocklist, cross-tab guard, open()/close()
├── components/rating/
│   ├── RatingCard.vue      # design A: ask → sending → thanks (± install)
│   └── RatingStars.vue     # radio group, 44 px targets, arrow keys, RTL
├── components/admin/AdminUserRatings.vue    # the Feedback tab on a person
├── pages/admin/feedback.vue                 # summary + list, filters in the address
├── layouts/app.vue          # mounts <LazyRatingCard v-if="prompt.visible">
├── layouts/admin.vue        # rail item { to: '/admin/feedback', key: 'feedback', section: 'feedback' }
├── components/shell/ProfileMenu.vue         # "Rate Tilw" item
├── pages/app/settings/account.vue           # "Rate Tilw" row
├── pages/admin/users/[id].vue               # TABS += 'feedback' when can('feedback')
├── composables/usePracticeLog.ts            # moment() after a reported run
├── pages/__mock.vue                         # knobs: force eligible, reset prompt state
└── assets/css/features/rating.css           # card + stars (tokens only)
i18n/locales/ar.json  en.json                # rating.*, admin.feedback.*, admin.nav.feedback, admin.permissions.feedback
app/content/legal.ts                         # PRIVACY: one line on ratings and reviews
nuxt.config.ts                               # runtimeConfig.public.appVersion from package.json
tests/unit/rating-ports.test.ts  rating-prompt.test.ts
tests/e2e/rating.spec.ts  admin-feedback.spec.ts
```

**Structure Decision**: same single Nuxt app. The card lives in the `app` layout, so it can appear on any studio page.
The composable decides where it actually shows. The admin parts reuse `AdminStat`, `AdminBarChart`,
`AdminSplitBar`, `AdminListState`, `AdminPeriodPicker` and `usePagedQuery`.

## Phases

- **Phase 0** (done): [research.md](./research.md).
- **Phase 1** (done): [data-model.md](./data-model.md), [contracts/ports.md](./contracts/ports.md), [quickstart.md](./quickstart.md); Figma frames next, then `gaps.md`.
- **Phase 2**: [tasks.md](./tasks.md) via `/speckit-tasks`, then `/speckit-implement`. Backend 010 goes first, or in parallel against the mock.

## Complexity Tracking

None.
