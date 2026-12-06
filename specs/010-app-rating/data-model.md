# Data model: In-app rating (client types)

All types live in `app/services/types.ts`. Dates are ISO strings.

```ts
export type RatingScore = 1 | 2 | 3 | 4 | 5
export type RatingSource = 'prompt' | 'menu'
export type RatingVia = 'web' | 'app'

export interface Rating {
  id: string
  score: RatingScore
  review: string | null      // trimmed; null when empty; ≤ 1000 chars
  source: RatingSource
  via: RatingVia
  createdAt: string
}

export interface RatingInput {
  score: RatingScore
  review?: string            // client trims; '' → omitted
  source: RatingSource
  via: RatingVia             // web build sends 'web'
  appVersion?: string        // runtimeConfig.public.appVersion (new: package.json version, set in nuxt.config.ts)
}

export interface RatingPrompt {
  eligible: boolean
  latest: Pick<Rating, 'score' | 'review' | 'createdAt'> | null
}

/** Admin list row. */
export interface AdminRating extends Rating {
  locale: Locale
  appVersion: string | null
  user: { id: string; name: string; email: string; status: AdminUserStatus }
}

export interface AdminRatingFilters {
  score?: RatingScore
  via?: RatingVia
  withReview?: boolean
  period?: AdminPeriodQuery
  cursor?: string | null
}

export interface RatingSummary {
  average: number | null     // latest rating per person in the period; null when none
  people: number
  ratings: number            // every rating in the period
  withReview: number
  byScore: Record<RatingScore, number>   // latest per person
  byDay: { date: string; count: number; average: number | null }[]
}
```

`ADMIN_SECTIONS` gains `'feedback'`.

## Card state (component-local)

`ask` → (Send) `sending` → `sent` | `error` (keeps score and review; retry). Close or Not now from `ask`/`error` →
`dismissed` (reported only for source `prompt`). Close from `sent` → hidden.

## Validation (client, mirrors the API)

- `score` is an integer from 1 to 5, required.
- `review` is at most 1,000 characters after trimming; the textarea's `maxlength` is 1000.
- Send stays disabled until a score is picked and while sending.
