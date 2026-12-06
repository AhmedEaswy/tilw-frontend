# Tasks: 010 In-app rating (web)

**Input**: [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md),
[contracts/ports.md](./contracts/ports.md), [quickstart.md](./quickstart.md). API: `backend/specs/010-app-rating`.

**Tests**: required. Constitution VI asks for an acceptance test per story, run on the mock.

Format: `- [ ] Txxx [P] [USn] what, where`. `[P]` means it can run in parallel with the other `[P]` tasks in the
same phase (they touch different files).

## Phase 1: Setup

- [ ] T001 Draw the Figma frames from design sample A (card: empty, star picked, sending, error, sent, sent + install,
  phone width; the profile menu item; the Settings → Account row; `/admin/feedback`; the person's Feedback tab) in
  Arabic and English, then list their node ids and any deviations in `specs/010-app-rating/gaps.md`
- [ ] T002 [P] Expose the app version: `runtimeConfig.public.appVersion` from `package.json` in `nuxt.config.ts`
- [ ] T003 [P] Add the empty `rating.*`, `admin.feedback.*`, `admin.nav.feedback` and `admin.permissions.feedback`
  keys to `i18n/locales/ar.json` and `i18n/locales/en.json`

## Phase 2: Foundational (blocks every story)

- [ ] T004 Add `RatingScore`, `RatingSource`, `RatingVia`, `Rating`, `RatingInput`, `RatingPrompt`, `AdminRating`,
  `AdminRatingFilters` and `RatingSummary`, and `'feedback'` in `ADMIN_SECTIONS`, in `app/services/types.ts`
  (data-model.md)
- [ ] T005 Add the `RatingPort` interface, `Services.ratings`, and `AdminPort.ratings`, `ratingSummary` and
  `userRatings` in `app/services/ports.ts` (contracts/ports.md)
- [ ] T006 [P] Add the query keys `qk.rating.prompt`, `qk.admin.ratings(filters)`, `qk.admin.ratingSummary(period)`
  and `qk.admin.userRatings(id)` in `app/services/query/keys.ts`
- [ ] T007 [P] Build the mock rating store in `app/services/mock/ratings.ts`:
  - KV `tilw:mock:ratings:v1`
  - per-person `askedAt`, `ratedAt` and `dismissals`
  - eligibility rules as in backend D2, using `mock.knobs.now()`, the account's `createdAt`, and the mock's practice
    sessions and takes
  - validation (`validation_failed`) and 5 a day (`rate_limited`)
  - knobs `ratingAlwaysEligible` and `resetRatingPrompt()`
- [ ] T008 Wire `ratings` into `app/services/mock/index.ts`; seed about 60 ratings over 90 days and the flag
  `ratings.prompt: true` in `app/services/mock/seed.ts` (depends on T007)
- [ ] T009 [P] HTTP adapter for `RatingPort`: four routes, the bare `Rating` answer, 204s and error mapping, in
  `app/services/http/index.ts`
- [ ] T010 Contract suite for both adapters (contracts/ports.md tests 1–5): mock directly, HTTP with a fake fetch, in
  `tests/unit/rating-ports.test.ts`

**Checkpoint**: `npm test -- rating-ports` passes on both adapters.

## Phase 3: User Story 1 — Rate Tilw when asked (P1) 🎯 MVP

**Goal**: an eligible person sees the corner card on a library page, rates with an optional review, and sees the
thanks state.
**Independent test**: quickstart scenarios 1–3 on the mock.

- [ ] T011 [P] [US1] Unit tests for the composable in `tests/unit/rating-prompt.test.ts`:
  - shows only on allowed routes and only after the 4 s settle
  - `asked()` is called on render, not on read
  - Not now calls `dismiss()`
  - the `sessionStorage` + `storage` event cross-tab guard
  - a failed eligibility read stays silent
  - the flag off means it never shows
- [ ] T012 [P] [US1] Build `RatingStars.vue` in `app/components/rating/RatingStars.vue`:
  - visually hidden native radios with SVG star labels
  - `v-model` score; hover preview
  - spoken labels "n of 5, word"
  - 44 px targets, visible focus, mirrors in RTL (research R6)
- [ ] T013 [US1] Build `useRatingPrompt()` in `app/composables/useRatingPrompt.ts`:
  - shared state `visible`, `source`, `latest`
  - reads `qk.rating.prompt` once per load after idle
  - the route allowlist: `/app/scripts`, `/app/recordings`, `/app/settings` index pages
  - the 4 s settle; `moment()`
  - `open('menu')`, `close()`, `dismiss()`, `markSent()`
  - the cross-tab guard; gated on `usePublicSettings().flag('ratings.prompt')`
  - (research R2–R4, R8, R11)
- [ ] T014 [US1] Build `RatingCard.vue` in `app/components/rating/RatingCard.vue`. It follows design A:
  - title, line, `RatingStars`, the score word
  - an optional review with a counter (maxlength 1000)
  - Send (disabled until a score is picked, loading while sending), Not now, close
  - states ask → sending → sent | error; the error keeps the input; `role="status"` on the thanks
  - Install the app for scores 4–5 via `usePwaInstall()`; Esc closes only while focus is inside
  - (depends on T012, T013)
- [ ] T015 [P] [US1] Write the card and star styles in `app/assets/css/features/rating.css`:
  - fixed at the inline-end corner, 384 px, `--tilw-z-banner`
  - full width under 480 px
  - `--rating-offset` above toasts and the offline banner
  - tokens only
  - import it from the component
- [ ] T016 [US1] Mount `<LazyRatingCard v-if="prompt.visible" />` in `app/layouts/app.vue`
- [ ] T017 [US1] Call `useRatingPrompt().moment()` after a reported run in `app/composables/usePracticeLog.ts`
  (after `logPractice` succeeds)
- [ ] T018 [P] [US1] Add the knobs "Rating: always eligible" and "Rating: reset prompt state" in `app/pages/__mock.vue`
- [ ] T019 [US1] Fill the `rating.*` copy in Arabic and English (title, line, five score words, review label and
  placeholder, counter, Send, Not now, Close, thanks title and line, Install the app, errors) in
  `i18n/locales/ar.json` and `i18n/locales/en.json`
- [ ] T020 [US1] Write the e2e suite in `tests/e2e/rating.spec.ts` (ar and en):
  - rate 4 stars with a review → thanks + install
  - rate 2 stars with no review → no install
  - Not now → none after reload
  - no card on rehearse or record while eligible
  - keyboard-only: Tab to the stars, arrows, Enter on Send
  - axe on the card

**Checkpoint**: story 1 works on its own; MVP.

## Phase 4: User Story 2 — Rate any time from the menu (P2)

**Goal**: "Rate Tilw" opens the card at any time, prefilled with the latest rating.
**Independent test**: quickstart scenario 4.

- [ ] T021 [P] [US2] Add the "Rate Tilw" menu item (hidden when the flag is off) that calls
  `useRatingPrompt().open('menu')`, in `app/components/shell/ProfileMenu.vue`
- [ ] T022 [P] [US2] Add a "Rate Tilw" row with a button in `app/pages/app/settings/account.vue`
- [ ] T023 [US2] Prefill the score and review from `latest` when `source === 'menu'`; never call `asked`/`dismiss`
  for menu, in `app/components/rating/RatingCard.vue`
- [ ] T024 [US2] Add the e2e case: a new account (not eligible) → menu → rate 2 → the mock stores source `menu`;
  reopen shows 2 prefilled. In `tests/e2e/rating.spec.ts`

## Phase 5: User Story 3 — Admins read feedback (P2)

**Goal**: `/admin/feedback` shows totals and a filterable list for admins with the feedback permission.
**Independent test**: quickstart scenario 5, first half.

- [ ] T025 [P] [US3] Add `ratings`, `ratingSummary` and `userRatings` to the mock admin (latest rating per person for
  the summary, keyset paging, filters) in `app/services/mock/admin.ts`
- [ ] T026 [P] [US3] Add the HTTP admin routes (`X-Next-Cursor`, period params as in analytics) in
  `app/services/http/admin.ts`
- [ ] T027 [US3] Extend the contract test with admin test 6 in `tests/unit/rating-ports.test.ts`
- [ ] T028 [US3] Build the page `app/pages/admin/feedback.vue`:
  - `definePageMeta` with the `admin` layout and middleware, guarded by `can('feedback')` with the console's
    no-access state
  - `useAdminPeriod`
  - an `AdminStat` row: average, people, ratings, with review
  - an `AdminSplitBar` of scores; an `AdminBarChart` by day
  - a paged table through `usePagedQuery`: date, person link, stars, review clamped to 2 lines with expand,
    source · via
  - filters in the address through `useQueryFilters`: score, via, withReview
  - (research R10)
- [ ] T029 [P] [US3] Add the rail item `{ to: '/admin/feedback', key: 'feedback', icon: 'mail', section: 'feedback' }`
  in `app/layouts/admin.vue`
- [ ] T030 [P] [US3] Add the `feedback` row to the permission matrix and its labels in
  `app/components/admin/AdminPermissionMatrix.vue`
- [ ] T031 [US3] Fill the `admin.feedback.*`, `admin.nav.feedback` and `admin.permissions.feedback` copy in Arabic and
  English in the locale files
- [ ] T032 [US3] Write the e2e suite in `tests/e2e/admin-feedback.spec.ts`:
  - as the seeded admin: 30 days, filter 1 star with a review, the rows match, open a person
  - as an admin without `feedback`: no rail item, `/admin/feedback` shows no access
  - axe

## Phase 6: User Story 4 — Ratings on the person's admin page (P3)

**Goal**: a Feedback tab on `/admin/users/[id]`, for admins with the feedback permission.
**Independent test**: quickstart scenario 5, second half.

- [ ] T033 [P] [US4] Build `app/components/admin/AdminUserRatings.vue`: the latest score and the history list
  (stars, review, source · via, date), with the empty state "hasn't rated yet"
- [ ] T034 [US4] Add the `feedback` tab to `TABS`, filtered by `can('feedback')` and resolving `AdminUserRatings`, in
  `app/pages/admin/users/[id].vue`
- [ ] T035 [US4] Add the e2e case: a seeded person with 3 ratings shows all 3, newest first; with no permission there
  is no tab. In `tests/e2e/admin-feedback.spec.ts`

## Phase 7: Polish & cross-cutting

- [ ] T036 [P] Add one line on ratings and reviews (kept by Tilw, not shared, deleted with the account) to `PRIVACY`
  in `app/content/legal.ts`, in both languages
- [ ] T037 [P] Add the feature to the Services section and the folder map in `README.md`
- [ ] T038 Check the card against the Figma frames by eye in Arabic and English, at light, dark and phone widths, and
  update `gaps.md`
- [ ] T039 Run `npm run typecheck`, `npm run lint` and `npm test`, and the Playwright suites `rating` and
  `admin-feedback` with `--trace off`, and fix any failures
- [ ] T040 Owner: once API 010 is on staging, turn on `ratings.prompt`, grant `feedback`, run quickstart scenarios
  1–6 against HTTP

## Dependencies

- Setup (T001–T003), then Foundational (T004–T010), then the stories.
- US1 needs only the foundation. US2 needs US1's card and composable (T013, T014). US3 needs only the foundation
  (T025–T026 add to the ports), so it can run in parallel with US1. US4 needs T025–T026 from US3.
- Polish comes last. T040 also needs backend 010 deployed.

```text
Setup → Foundational ─┬─ US1 ── US2
                      └─ US3 ── US4
                                    └→ Polish
```

## Parallel examples

- Foundational: T006, T007, T009 together; then T008; then T010.
- US1: T011, T012, T015, T018 together; then T013 → T014 → T016/T017; then T019, T020.
- US3: T025, T026, T029, T030 together; then T027, T028; then T031, T032.
- Across stories: one person on US1 while another does US3.

## Implementation strategy

1. **MVP**: Setup, Foundational, then US1. Demo on the mock: the card, rating, Not now, calm surfaces.
2. Add US2 (menu); ship the web build with the flag off.
3. Add US3 and US4 (console). With backend 010 deployed, turn the flag on in staging (T040), then production.
