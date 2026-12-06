# Memory — Feature 010: In-app rating

Last updated: 2026-12-06

## What was built

Planning only. No app code yet. Both repos are on branch `feat/rating` (branched from `ccr-5c3fe795-7405v4`), pushed to origin.

**tilw-frontend** (`specs/010-app-rating/`):

| File | What it holds |
|---|---|
| `spec.md` | 4 user stories, FR-001…FR-015, SC-001…SC-006 |
| `checklists/requirements.md` | quality checklist, all items pass |
| `plan.md` | the plan |
| `research.md` | decisions R1–R11 |
| `data-model.md` | client types |
| `contracts/ports.md` | `RatingPort` plus 3 `AdminPort` methods, mock rules, contract tests |
| `quickstart.md` | end-to-end checks |
| `tasks.md` | T001–T040, organised by story |

`CLAUDE.md` now points to `specs/010-app-rating/plan.md`, and `.specify/feature.json` points to `specs/010-app-rating`.

**tilw-backend** (`specs/010-app-rating/`):

| File | What it holds |
|---|---|
| `spec.md` | decisions D1–D7, data, routes |
| `plan.md` | the plan |
| `contracts/openapi.yaml` | 7 routes (checked that it parses) |
| `tasks.md` | T001–T010 |

**Design canvas**: "Tilw · In-app rating — 3 design samples" (claude.ai artifact slug `79447c8e-9dbb-4b1d-b3df-97ef114b9dde`). Its artboards are:
- A · Corner card (chosen)
- B · Inline band
- C · Centered dialog

## Decisions made

- **Rating**: 1–5 stars plus an optional review of up to 1,000 characters. No NPS.
- **Eligibility** (the API decides), all must hold:
  - the account is at least 1 day old
  - at least 3 practice sessions or 1 take
  - no rating in the last 3 days
  - not asked in the last 3 hours
  - fewer than 3 dismissals in a row (a rating resets the count)
  - the flag `ratings.prompt` is on
  The values live in `config/ratings.php`.
- **Design A (corner card)**:
  - Placement: bottom inline-end corner, 384 px wide; full width under 480 px.
  - Pages: shown only on the `/app/scripts`, `/app/recordings` and `/app/settings` index pages. Never on the reader, record, floating prompter, `/remote` or `/admin`.
  - Behaviour: it is not a modal. "Asked" is reported only once the card actually renders.
- **"Rate Tilw" entry**: in the profile menu and Settings → Account. It opens the card at any time, prefilled with the latest rating (source `menu`).
- **Thanks state**: offers "Install the app" for scores 4–5 (uses `usePwaInstall`).
- **Admin access**: a new admin section `feedback` (`AdminSection::Feedback`, plus `feedback` in `ADMIN_SECTIONS`). It is NOT in `AdminAccess::DEFAULT`, so only the super admin has it until it is granted.
- **Admin pages**: a new `/admin/feedback` page (summary and a list) and a Feedback tab on `/admin/users/[id]`.
- **Admin totals**: computed from each person's latest rating in the period; the list shows every rating.
- **Flag `ratings.prompt`**: created OFF by an API migration. When it is off, there is no card and no menu entry. It is on in the mock seed.
- **Limits**: 5 ratings a day per person; the asked/dismiss routes are limited to 60 an hour.
- **Account data**: ratings are included in the account export and deleted with the account (FK cascade).
- **Native mobile app**: out of scope for now (`via: app` is already allowed).
- **Branching**: skipped the spec-kit `speckit.git.feature` branch hook, because work must stay on `ccr-5c3fe795-7405v4`.

## Problems solved

- **API response shapes**: bare objects; admin lists are a JSON array with the next cursor in the `X-Next-Cursor` header.
- **OpenAPI security schemes**: named `cookieAuth` / `bearerAuth`, as in the earlier contracts.
- **Admin user statuses**: `active`, `suspended`, `deletion_scheduled`, `admin`.
- **Mock seed account**: the seeded person is `layan@example.com`.
- **Migration naming**: migrations are dated `2027_03_*`, so the next one is `2027_03_22_*`.

## Current state

- Spec, plan, contracts and tasks are committed and pushed in both repos:
  - frontend: `c6553f1`
  - backend: `4aeb363`
- No implementation has started. Every task is unchecked.

## Next session starts with

1. On your machine, run `git fetch && git checkout feat/rating` in both repos.
2. Decide on frontend T001 (Figma frames from design A). The constitution requires the frames before any UI build.
3. Meanwhile, start the parts that don't need Figma:
   - backend `specs/010-app-rating/tasks.md`: T001 (enums, config, `AdminSection::Feedback`), then T002 (migrations)
   - frontend Phase 2 (T004–T010: types, ports, mock, HTTP, contract tests)
   You can use `/speckit-implement`.

## Open questions

- Who draws the Figma frames (T001), and should the build wait for them?
- Confirm that `feedback` should be left out of the default admin grant (only the super admin until it is granted).
- Confirm the admin totals rule (latest rating per person).
- After 3 "Not now"s in a row the prompt stops until the person rates from the menu. Should it come back after some
  time instead?
