/**
 * Feature 010: the mock's in-app rating (backend specs/010-app-rating, decisions D1–D7).
 * The eligibility rule matches the API's (flag on, never rated), so the card behaves the same in dev as against the real server.
 * State lives in its own KV key; the admin mock reads the same key for the console's lists and totals.
 */
import type { RatingPort } from '../ports'
import {
  PortError, RATING_REVIEW_MAX, type Locale, type Rating, type RatingInput, type RatingPrompt, type RatingScore, type RatingSource, type RatingVia,
} from '../types'
import type { KV } from './db'

export const RATINGS_KEY = 'tilw:mock:ratings:v1'
const HOUR = 3_600_000
const DAY = 24 * HOUR

/** The API's `config/ratings.php` value. */
export const RATING_RULES = { perDay: 5 } as const

export interface StoredRating {
  id: string
  userId: string
  score: RatingScore
  review: string | null
  source: RatingSource
  via: RatingVia
  locale: Locale
  appVersion: string | null
  createdAt: number
}

interface PromptState { askedAt: number | null; ratedAt: number | null; dismissals: number }

export interface RatingsState {
  ratings: StoredRating[]
  prompt: Record<string, PromptState>
  seeded: boolean
  /** Dev knob: ignore the rules (the flag still counts). */
  alwaysEligible: boolean
}

function parseRatings(kv: KV): Partial<RatingsState> | null {
  try {
    const raw = kv.getItem(RATINGS_KEY)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export function readRatings(kv: KV): RatingsState {
  const s = parseRatings(kv)
  return { ratings: s?.ratings ?? [], prompt: s?.prompt ?? {}, seeded: s?.seeded ?? false, alwaysEligible: s?.alwaysEligible ?? false }
}

export const ratingOut = (r: StoredRating): Rating => ({
  id: r.id, score: r.score, review: r.review, source: r.source, via: r.via, createdAt: new Date(r.createdAt).toISOString(),
})

export interface MockRatingsDeps {
  kv: KV
  now: () => number
  call: <T>(fn: () => T) => Promise<T>
  /** The signed-in person, or null. */
  user: () => { id: string; createdAt: string; locale: Locale } | null
  flag: (key: string) => boolean
  /** Creates the `ratings.prompt` flag (on) for a mock state from before the feature. */
  ensureFlag: () => void
  /** The seeded people the demo ratings are spread over. */
  seedPeople: () => { id: string; locale: Locale }[]
}

const uid = () => `rat_${Math.random().toString(36).slice(2, 10)}`

const REVIEWS: Record<Locale, string[]> = {
  ar: ['التطبيق رائع للتسجيل اليومي.', 'أتمنى إضافة خطوط أكثر للقراءة.', 'سهل جداً، والقراءة مريحة.', 'يتوقف أحياناً عند التسجيل الطويل.', 'أفضل ملقّن جرّبته بالعربية.'],
  en: ['Great for my daily videos.', 'Please add more reading fonts.', 'Simple and calm, love it.', 'Recording sometimes stops on long takes.', 'The phone remote is a lifesaver.'],
}

export function createMockRatings(d: MockRatingsDeps) {
  const tx = <T>(fn: (s: RatingsState) => T): T => {
    const s = readRatings(d.kv)
    const out = fn(s)
    d.kv.setItem(RATINGS_KEY, JSON.stringify(s))
    return out
  }
  const promptOf = (s: RatingsState, userId: string): PromptState => (s.prompt[userId] ??= { askedAt: null, ratedAt: null, dismissals: 0 })
  const signedIn = () => {
    const u = d.user()
    if (!u) throw new PortError('unauthenticated')
    return u
  }

  /** About 60 ratings over 90 days across the seeded people, so the console has data (once). */
  function seed() {
    if (readRatings(d.kv).seeded) return
    d.ensureFlag()
    const people = d.seedPeople()
    tx((s) => {
      s.seeded = true
      if (!people.length) return
      const t = d.now()
      const SCORES: RatingScore[] = [5, 4, 5, 3, 4, 5, 2, 4, 1, 5, 4, 3]
      for (let k = 0; k < 60; k++) {
        const p = people[(k * 7) % people.length]!
        const review = k % 5 < 2 ? REVIEWS[p.locale][k % REVIEWS[p.locale].length]! : null
        s.ratings.push({
          id: `rat_seed${k}`, userId: p.id, score: SCORES[k % SCORES.length]!, review, source: k % 4 === 0 ? 'menu' : 'prompt',
          via: k % 9 === 4 ? 'app' : 'web', locale: p.locale, appVersion: '1.0.0', createdAt: t - Math.floor((k * 1.5 + 0.3) * DAY),
        })
      }
    })
  }

  /** Backend D2: the app asks after every saved take until the person has rated once (card or menu). */
  function eligible(userId: string, s: RatingsState): boolean {
    if (!d.flag('ratings.prompt')) return false
    if (s.alwaysEligible) return true
    return !s.ratings.some(r => r.userId === userId) && s.prompt[userId]?.ratedAt == null
  }

  const port: RatingPort = {
    prompt: () => d.call((): RatingPrompt => {
      const u = signedIn()
      const s = readRatings(d.kv)
      const mine = s.ratings.filter(r => r.userId === u.id).sort((a, b) => b.createdAt - a.createdAt)[0]
      return {
        eligible: eligible(u.id, s),
        latest: mine ? { score: mine.score, review: mine.review, createdAt: new Date(mine.createdAt).toISOString() } : null,
      }
    }),
    asked: () => d.call(() => {
      const u = signedIn()
      tx(s => (promptOf(s, u.id).askedAt = d.now()))
    }),
    dismiss: () => d.call(() => {
      const u = signedIn()
      tx((s) => {
        const p = promptOf(s, u.id)
        p.dismissals += 1
        p.askedAt = d.now()
      })
    }),
    rate: (input: RatingInput) => d.call((): Rating => {
      const u = signedIn()
      const fields: Record<string, string> = {}
      if (!Number.isInteger(input.score) || input.score < 1 || input.score > 5) fields.score = 'invalid'
      const review = typeof input.review === 'string' ? input.review.trim() : ''
      if (review.length > RATING_REVIEW_MAX) fields.review = 'too_long'
      if (!['prompt', 'menu'].includes(input.source)) fields.source = 'invalid'
      if (!['web', 'app'].includes(input.via)) fields.via = 'invalid'
      if (Object.keys(fields).length) throw new PortError('validation', fields)
      return tx((s) => {
        const t = d.now()
        const today = s.ratings.filter(r => r.userId === u.id && t - r.createdAt < DAY).length
        if (today >= RATING_RULES.perDay) throw new PortError('rate_limited')
        const rec: StoredRating = {
          id: uid(), userId: u.id, score: input.score, review: review || null, source: input.source, via: input.via,
          locale: u.locale, appVersion: input.appVersion?.slice(0, 32) || null, createdAt: t,
        }
        s.ratings.push(rec)
        const p = promptOf(s, u.id)
        p.ratedAt = t
        p.dismissals = 0
        return ratingOut(rec)
      })
    }),
  }

  const controls = {
    alwaysEligible: () => readRatings(d.kv).alwaysEligible,
    setAlwaysEligible: (on: boolean) => tx(s => (s.alwaysEligible = on)),
    /** Clears asked / dismissals and the ratings people sent in dev, so the card asks again (the seeded ratings stay). */
    resetPrompt: () => tx((s) => {
      s.prompt = {}
      s.ratings = s.ratings.filter(r => r.id.startsWith('rat_seed'))
    }),
  }

  return { port, controls, seed }
}
