# Feature Specification: In-app rating

**Feature Branch**: `ccr-5c3fe795-7405v4` (session branch; spec folder `010-app-rating`)

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "We need to ask for the user rate inside the app." Decisions from the owner (2026-12-06):
1–5 stars with an optional written review; ask after every saved take until the person has rated once (changed
2026-12-06, replacing the time windows); results in a new admin **Feedback** section and on each person's admin page; design **A · corner card**
(canvas "Tilw · In-app rating — 3 design samples"); native mobile app later. The API's half is
`backend/specs/010-app-rating`.

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Rate Tilw when asked (Priority: P1)

A signed-in person who has just saved a take sees a small card in the bottom corner of Recordings (the
inline-end corner: bottom-left in Arabic, bottom-right in English). It asks "How are you finding Tilw so far?" with five
stars, an optional review box and two buttons, **Send** and **Not now**. They pick a star, may write a few words, and
send. The card thanks them; people who gave 4 or 5 stars and have not installed the app are offered "Install the app".

**Why this priority**: it is the feature: without the prompt there are no ratings.

**Independent Test**: on the mock, save a take as a person who never rated, rate 4 stars with a review, and see the
thanks state; the rating is stored with score, review and date.

**Acceptance Scenarios**:

1. **Given** a person who never rated saves a take, **When** Recordings has settled, **Then** the corner card appears without
   moving or covering the script list's controls, and keyboard focus is not taken from them.
2. **Given** the card with no star picked, **When** the person looks at Send, **Then** it is disabled.
3. **Given** a star is picked and the review is empty, **When** they press Send, **Then** the rating is saved and the
   thanks state shows.
4. **Given** a star is picked and a review written, **When** they press Send, **Then** both are saved.
5. **Given** a score of 4 or 5 and the app is not installed, **When** the thanks state shows, **Then** it offers
   "Install the app"; with 1–3, or when already installed, it does not.
6. **Given** the card, **When** the person presses Not now or the close button, **Then** it closes and they are not
   asked again until their next saved take.
7. **Given** a person who has rated (from the card or the menu), **When** they save another take, **Then** no card shows.

---

### User Story 2 - Rate any time from the menu (Priority: P2)

A person who wants to give feedback without waiting opens the profile menu (or Settings → Account) and chooses
"Rate Tilw". The same card opens, prefilled with their latest rating if they have one.

**Why this priority**: lets keen people give feedback and change a rating; it doesn't depend on the eligibility rules.

**Independent Test**: as a new account (not eligible), open the profile menu, choose Rate Tilw, rate 2 stars; the rating
is stored with source "menu".

**Acceptance Scenarios**:

1. **Given** any signed-in person, **When** they choose Rate Tilw, **Then** the card opens whatever the eligibility rules
   say.
2. **Given** they rated before, **When** the card opens, **Then** their latest score and review are shown and sending
   adds a new rating (history is kept).

---

### User Story 3 - Admins read feedback (Priority: P2)

An admin with the new **Feedback** permission opens Feedback in the console. They see the average score, how many
people rated, the share of each score and the trend by day for a chosen period, and a list of ratings (newest first)
with person, score, review, where it came from (prompt or menu, web or app) and date. They can filter by score, period
and "with review only", and open the person.

**Why this priority**: the ratings are only useful if staff can read them.

**Independent Test**: on the mock with seeded ratings, open `/admin/feedback`, filter to 1–2 stars with review, open a
person.

**Acceptance Scenarios**:

1. **Given** an admin without the Feedback permission, **When** they open the console, **Then** Feedback is not in the
   rail and its address shows the console's "no access" state.
2. **Given** seeded ratings, **When** the admin filters by 1 star, **Then** only 1-star ratings are listed and the
   totals stay for the whole period.
3. **Given** a person who rated several times, **When** totals are shown, **Then** the average and score shares count
   only each person's latest rating in the period; the list shows every rating.

---

### User Story 4 - Ratings on the person's admin page (Priority: P3)

On a person's admin page, a "Ratings" panel shows their latest score and their rating history (score, review, source,
date), for admins with the Feedback permission.

**Why this priority**: useful for support conversations; builds on story 3.

**Independent Test**: open a seeded person with three ratings; the panel lists all three, newest first.

**Acceptance Scenarios**:

1. **Given** a person with no ratings, **When** the admin opens them, **Then** the panel says they haven't rated yet.
2. **Given** an admin without the Feedback permission, **When** they open a person, **Then** the panel is not shown.

---

### Edge Cases

- The person is offline when they press Send: the card keeps their score and review and shows the usual offline error;
  nothing is lost and they can retry.
- The prompt is due while the person is on rehearse, record, the floating prompter, the phone remote or any admin page:
  it is never shown there; it waits for the next library visit.
- The person opens two tabs: once one tab is answered or dismissed, the other does not ask again in this session.
- The eligibility check fails (network, server error): no card, no error shown.
- Review longer than 1,000 characters: typing stops at the limit and the counter shows it.
- The account is suspended or deleted: their ratings leave the admin lists with the account (deleted) or stay with a
  "suspended" badge (suspended).
- The feature is switched off by admins: no prompt; the menu entry is hidden too.
- Dismissed 3 times in a row without rating: the prompt stops until they rate from the menu (counter resets).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The app MUST show the rating prompt only after the person saves a take, only to signed-in people who are
  eligible as decided by the server, and only on the library pages or a take's details page (where a saved take lands).
- **FR-002**: A person is eligible while they have never rated (from the card or the menu) and the platform switch for
  the prompt is on. There is no account age, usage, time window or dismissal limit: every saved take asks again
  until they rate.
- **FR-003**: The prompt MUST be the corner card of design A: title, one-line explanation, five stars, the word for the
  picked score (Poor, Fair, Good, Very good, Excellent), an optional review box (up to 1,000 characters, with a
  counter), Send (disabled until a star is picked), Not now and a close button.
- **FR-004**: Showing the card MUST count as "asked"; Not now or close MUST count as a dismissal.
- **FR-005**: Sending MUST store the score, the review (if any), the source (prompt or menu), the platform (web or app),
  the app version and the interface language, and show a thanks state.
- **FR-006**: The thanks state MUST offer "Install the app" for scores 4–5 when the app can be installed and isn't.
- **FR-007**: The profile menu and Settings → Account MUST offer "Rate Tilw", which opens the card regardless of
  eligibility, showing the person's latest rating if any.
- **FR-008**: The stars MUST work as one radio group: arrow keys move, each star has a spoken label ("4 of 5, Very
  good"), focus is visible, targets are at least 44 px, and the layout mirrors in right-to-left.
- **FR-009**: All copy MUST exist in Arabic and English.
- **FR-010**: The console MUST have a Feedback section, visible only to admins with the Feedback permission, with
  totals (average, count of people, share per score, by day) for a chosen period and a paged list of ratings filterable
  by score, period, platform and "with review".
- **FR-011**: Totals MUST count each person's latest rating in the period; the list MUST show all ratings.
- **FR-012**: A person's admin page MUST show a Ratings panel (latest score and history) to admins with the Feedback
  permission.
- **FR-013**: Admins MUST be able to switch the prompt on and off from console settings without a release.
- **FR-014**: A person's ratings MUST be included in their account export and deleted with their account.
- **FR-015**: Ratings MUST NOT be sent to any third party; the privacy page MUST say that ratings and reviews are kept by
  Tilw to improve the app.

### Key Entities

- **Rating**: one answer from one person: score 1–5, optional review (≤1,000 characters), source (prompt | menu),
  platform (web | app), app version, language, date. A person has many.
- **Prompt state** (per person): when they were last asked, when they last rated, dismissals in a row.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: An eligible person can rate in under 10 seconds (one tap on a star and Send).
- **SC-002**: The prompt never appears on reading, recording, remote or admin screens (0 occurrences in e2e runs).
- **SC-003**: The prompt shows at most once per saved take, and never after the person has rated.
- **SC-004**: Within the first month, at least 15% of people shown the prompt send a rating.
- **SC-005**: Admins can see the average score and read the low-score reviews for any period within 3 clicks of
  opening the console.
- **SC-006**: Both languages pass the keyboard-only run and AA contrast checks on the card and the Feedback page.

## Assumptions

- The mobile app's native store review prompt is out of scope; the stored data allows the app to send ratings later
  (platform "app").
- "Finished practice run" and "saved take" use the existing practice-session and take records.
- The prompt's moment is a saved take: it shows on the take's details page shortly after the studio lands there; browsing the
  library alone never shows it.
- The Feedback permission is a new admin section next to the existing ones; super admins have it.
- Ratings are not editable or deletable by the person; a new rating replaces the old one in totals.
- Figma frames for the card (empty, picked, sent, thanks with install) in Arabic and English and for the Feedback page
  are drawn before build, from the design A sample (constitution II).
