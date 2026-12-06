# Port contract: In-app rating

## RatingPort (`services.ratings`)

```ts
export interface RatingPort {
  /** Eligibility and the person's latest rating. Never throws for "not eligible". */
  prompt(): Promise<RatingPrompt>
  /** The card was shown (source prompt only). */
  asked(): Promise<void>
  /** Not now / close without rating (source prompt only). */
  dismiss(): Promise<void>
  /** `validation_failed` (score/review), `rate_limited` (5 a day). */
  rate(input: RatingInput): Promise<Rating>
}
```

| Method | HTTP |
|---|---|
| `prompt` | `GET /api/user/rating-prompt` |
| `asked` | `POST /api/user/rating-prompt/asked` → 204 |
| `dismiss` | `POST /api/user/rating-prompt/dismiss` → 204 |
| `rate` | `POST /api/ratings` → 201 `Rating` (bare object) |

## AdminPort additions

```ts
/** Section feedback (view). Newest first; cursor from `X-Next-Cursor`. */
ratings(filters: AdminRatingFilters): Promise<Page<AdminRating>>
/** Section feedback (view). Latest rating per person in the period. */
ratingSummary(period: AdminPeriodQuery): Promise<RatingSummary>
/** Section feedback (view). That person's ratings, newest first. */
userRatings(userId: string): Promise<Rating[]>
```

| Method | HTTP |
|---|---|
| `ratings` | `GET /api/admin/ratings?score=&via=&withReview=1&days=\|from=&to=&cursor=` |
| `ratingSummary` | `GET /api/admin/ratings/summary?days=\|from=&to=` |
| `userRatings` | `GET /api/admin/users/{id}/ratings` |

Errors are the existing codes: `forbidden` (no feedback permission), `not_found`, `validation_failed`, `rate_limited`, `network`.

## Mock behaviour

- The eligibility rules match the API's (backend spec D2). They use the mock's own practice sessions and takes, the
  account's `createdAt`, and stored `askedAt`, `ratedAt` and `dismissals`.
- `/__mock` knobs:
  - **Rating: always eligible** (ignores the rules, still respects the flag)
  - **Rating: reset prompt state**
- The seed has about 60 ratings over 90 days across the seeded people (a mix of scores, about 40% with a review,
  Arabic and English), so the admin page has data.
- The flag `ratings.prompt` is on in the mock seed, so the card can be seen in dev.

## Contract tests (`tests/unit/rating-ports.test.ts`, both adapters)

1. `prompt()` returns `eligible: false` and `latest: null` for a fresh account.
2. `rate()` with score 3 and no review returns a rating with `review: null` and `source` echoed.
3. `rate()` rejects score 0 and score 6, and a 1,001-character review, with `validation_failed`.
4. After `rate()`, `prompt().latest` is that rating and `eligible` is false.
5. `dismiss()` three times leads to `eligible: false` even when every other rule passes (mock).
6. Admin: `ratingSummary` counts only the latest rating per person; `ratings({ score: 1 })` returns only 1-star rows;
   paging returns `nextCursor` until the end.
