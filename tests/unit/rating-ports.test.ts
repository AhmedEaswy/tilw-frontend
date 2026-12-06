import { beforeEach, describe, expect, it } from 'vitest'
import { createMockServices } from '~/services/mock'
import { memoryKV } from '~/services/mock/db'
import { MOCK_ADMIN_EMAIL } from '~/services/mock/admin'
import { SEED_PASSWORD } from '~/services/mock/seed'
import { createHttpServices } from '~/services/http'
import { isPortError } from '~/services/types'

// Feature 010: the rating port contract (specs/010-app-rating/contracts/ports.md, tests 1–6) against the mock
// (eligibility rules as in backend D2) and the HTTP adapter (routes, shapes, errors).

const noSleep = () => Promise.resolve()
const DAY = 86_400_000
async function code(p: Promise<unknown>) {
  try {
    await p
    return 'ok'
  } catch (e) {
    return isPortError(e) ? e.code : 'thrown'
  }
}

describe('rating port · mock', () => {
  let m: ReturnType<typeof createMockServices>
  const api = () => m.services.ratings
  const move = (ms: number) => m.db.setKnobs({ clockOffsetMs: (m.db.knobs.clockOffsetMs || 0) + ms })
  beforeEach(async () => {
    m = createMockServices(memoryKV(), { origin: 'http://test', sleep: noSleep })
    await m.services.auth.signIn({ email: 'layan@example.com', password: SEED_PASSWORD })
  })

  it('1 · a person who never rated is eligible, with no latest rating', async () => {
    expect(await api().prompt()).toEqual({ eligible: true, latest: null })
  })

  it('2 · rates with score 3 and no review; the review is trimmed, empty becomes null', async () => {
    const r = await api().rate({ score: 3, source: 'menu', via: 'web' })
    expect(r).toMatchObject({ score: 3, review: null, source: 'menu', via: 'web' })
    expect(Date.parse(r.createdAt)).not.toBeNaN()
    expect((await api().rate({ score: 4, review: '   ', source: 'prompt', via: 'web' })).review).toBeNull()
    expect((await api().rate({ score: 4, review: '  nice  ', source: 'prompt', via: 'web' })).review).toBe('nice')
  })

  it('3 · refuses score 0 and 6 and a 1,001-character review', async () => {
    expect(await code(api().rate({ score: 0 as 1, source: 'prompt', via: 'web' }))).toBe('validation')
    expect(await code(api().rate({ score: 6 as 5, source: 'prompt', via: 'web' }))).toBe('validation')
    expect(await code(api().rate({ score: 5, review: 'x'.repeat(1001), source: 'prompt', via: 'web' }))).toBe('validation')
    expect(await code(api().rate({ score: 5, review: 'x'.repeat(1000), source: 'prompt', via: 'web' }))).toBe('ok')
  })

  it('allows 5 ratings a day', async () => {
    for (let i = 0; i < 5; i++) await api().rate({ score: 5, source: 'menu', via: 'web' })
    expect(await code(api().rate({ score: 5, source: 'menu', via: 'web' }))).toBe('rate_limited')
    move(DAY + 1000)
    expect(await code(api().rate({ score: 5, source: 'menu', via: 'web' }))).toBe('ok')
  })

  it('4 · after rating, latest is that rating and it never asks again', async () => {
    await api().rate({ score: 2, review: 'slow', source: 'prompt', via: 'web' })
    const p = await api().prompt()
    expect(p.eligible).toBe(false)
    expect(p.latest).toMatchObject({ score: 2, review: 'slow' })
    move(400 * DAY)
    expect((await api().prompt()).eligible).toBe(false)
  })

  it('a menu rating stops the asking too', async () => {
    await api().rate({ score: 5, source: 'menu', via: 'web' })
    expect((await api().prompt()).eligible).toBe(false)
  })

  it('5 · asked and Not now never stop the next ask', async () => {
    await api().asked()
    expect((await api().prompt()).eligible).toBe(true)
    for (let i = 0; i < 5; i++) await api().dismiss()
    expect((await api().prompt()).eligible).toBe(true)
  })

  it('follows the flag, and the knobs force or reset the state', async () => {
    await api().rate({ score: 3, source: 'prompt', via: 'web' })
    expect((await api().prompt()).eligible).toBe(false)
    m.knobs.ratings.resetPrompt()
    expect((await api().prompt()).eligible).toBe(true)
    await m.services.auth.signOut()
    await m.services.auth.signIn({ email: MOCK_ADMIN_EMAIL, password: SEED_PASSWORD })
    await m.services.admin.setFlag('ratings.prompt', { enabled: false })
    m.knobs.ratings.setAlwaysEligible(true)
    expect((await api().prompt()).eligible).toBe(false)
    await m.services.admin.setFlag('ratings.prompt', { enabled: true })
    expect((await api().prompt()).eligible).toBe(true)
  })

  it('needs a session', async () => {
    await m.services.auth.signOut()
    expect(await code(api().prompt())).toBe('unauthenticated')
    expect(await code(api().rate({ score: 5, source: 'menu', via: 'web' }))).toBe('unauthenticated')
  })
})

describe('rating admin · mock', () => {
  let m: ReturnType<typeof createMockServices>
  const admin = () => m.services.admin
  beforeEach(async () => {
    m = createMockServices(memoryKV(), { origin: 'http://test', sleep: noSleep })
    await m.services.auth.signIn({ email: MOCK_ADMIN_EMAIL, password: SEED_PASSWORD })
  })

  it('6 · the summary counts only the latest rating per person; filters and paging', async () => {
    const all = await admin().ratings({ period: 90 })
    expect(all.items.length).toBe(50)
    expect(all.nextCursor).not.toBeNull()
    const rest = await admin().ratings({ period: 90, cursor: all.nextCursor })
    expect(rest.nextCursor).toBeNull()
    const rows = [...all.items, ...rest.items]
    expect(rows.length).toBeGreaterThanOrEqual(55)
    expect(rows.map(r => r.createdAt)).toEqual([...rows.map(r => r.createdAt)].sort().reverse())
    expect(rows[0]!.user.email).toMatch(/@example\.com$/)

    const ones = await admin().ratings({ period: 90, score: 1, withReview: false })
    expect(ones.items.length).toBeGreaterThan(0)
    expect(ones.items.every(r => r.score === 1)).toBe(true)
    expect((await admin().ratings({ period: 90, withReview: true })).items.every(r => r.review !== null)).toBe(true)
    expect((await admin().ratings({ period: 90, via: 'app' })).items.every(r => r.via === 'app')).toBe(true)

    const s = await admin().ratingSummary(90)
    const people = new Set(rows.map(r => r.user.id))
    expect(s.people).toBe(people.size)
    expect(s.ratings).toBe(rows.length)
    expect(Object.values(s.byScore).reduce((n, x) => n + x, 0)).toBe(people.size)
    expect(s.byDay.reduce((n, x) => n + x.count, 0)).toBe(s.ratings)
    expect(s.byDay.length).toBeGreaterThanOrEqual(90)
    const latest = new Map<string, number>()
    for (const r of [...rows].reverse()) latest.set(r.user.id, r.score)
    const avg = [...latest.values()].reduce((n, x) => n + x, 0) / latest.size
    expect(s.average).toBe(Math.round(avg * 10) / 10)
  })

  it('lists one person\'s ratings newest first', async () => {
    const row = (await admin().ratings({ period: 90 })).items[0]!
    const mine = await admin().userRatings(row.user.id)
    expect(mine.length).toBeGreaterThan(0)
    expect(mine.map(r => r.createdAt)).toEqual([...mine.map(r => r.createdAt)].sort().reverse())
    expect(await code(admin().userRatings('nobody'))).toBe('not_found')
  })

  it('needs the feedback section; it is not part of the default grant', async () => {
    m.knobs.admin.setRole('u_admin2', 'admin', { users: 'edit' })
    await m.services.auth.signOut()
    await m.services.auth.signIn({ email: 'ops@example.com', password: SEED_PASSWORD })
    expect(await code(admin().ratings({}))).toBe('forbidden')
    expect(await code(admin().ratingSummary(30))).toBe('forbidden')
    expect(await code(admin().userRatings('u_layan'))).toBe('forbidden')
    await m.services.auth.signOut()
    await m.services.auth.signIn({ email: MOCK_ADMIN_EMAIL, password: SEED_PASSWORD })
    m.knobs.admin.setRole('u_admin2', 'admin', { feedback: 'view' })
    await m.services.auth.signOut()
    await m.services.auth.signIn({ email: 'ops@example.com', password: SEED_PASSWORD })
    expect(await code(admin().ratingSummary(30))).toBe('ok')
  })

  it('an empty period has a null average and zero days', async () => {
    m.db.setKnobs({ clockOffsetMs: 400 * DAY })
    const s = await admin().ratingSummary(7)
    expect(s).toMatchObject({ average: null, people: 0, ratings: 0, withReview: 0 })
    expect(s.byDay.every(d => d.count === 0 && d.average === null)).toBe(true)
  })
})

// ---------- HTTP adapter ----------

interface Call { method: string; url: string; body: unknown }
function fakeApi(handler: (c: Call) => { status?: number; json?: unknown; headers?: Record<string, string> }) {
  const calls: Call[] = []
  const f = (async (url: string, init: RequestInit = {}) => {
    const raw = init.body
    const c: Call = { method: init.method ?? 'GET', url: String(url).replace('http://api.test', ''), body: typeof raw === 'string' ? JSON.parse(raw) : raw }
    if (c.url.endsWith('/sanctum/csrf-cookie')) return new Response(null, { status: 204 })
    calls.push(c)
    const r = handler(c)
    return new Response(r.status === 204 ? null : JSON.stringify(r.json ?? null), { status: r.status ?? 200, headers: r.headers })
  }) as unknown as typeof fetch
  return { services: createHttpServices({ baseUrl: 'http://api.test', fetch: f, readCookie: () => 'x' }).services, calls }
}

describe('rating port · HTTP', () => {
  const RATING = { id: 'r1', score: 3, review: null, source: 'prompt', via: 'web', createdAt: '2026-12-06T10:00:00Z' }

  it('maps the four routes and their answers', async () => {
    const { services, calls } = fakeApi((c) => {
      if (c.url === '/api/user/rating-prompt') return { json: { eligible: false, latest: null } }
      if (c.url === '/api/ratings') return { status: 201, json: RATING }
      return { status: 204 }
    })
    expect(await services.ratings.prompt()).toEqual({ eligible: false, latest: null })
    await services.ratings.asked()
    await services.ratings.dismiss()
    expect(await services.ratings.rate({ score: 3, source: 'prompt', via: 'web', appVersion: '1.0.0' })).toEqual(RATING)
    expect(calls.map(c => `${c.method} ${c.url}`)).toEqual([
      'GET /api/user/rating-prompt',
      'POST /api/user/rating-prompt/asked',
      'POST /api/user/rating-prompt/dismiss',
      'POST /api/ratings',
    ])
    expect(calls[3]!.body).toEqual({ score: 3, source: 'prompt', via: 'web', appVersion: '1.0.0' })
  })

  it('maps validation and the daily limit', async () => {
    let status = 422
    const { services } = fakeApi(() => (status === 422
      ? { status, json: { code: 'validation', message: '', fields: { score: 'invalid' } } }
      : { status, json: { code: 'rate_limited', message: '' }, headers: { 'Retry-After': '3600' } }))
    expect(await code(services.ratings.rate({ score: 3, source: 'prompt', via: 'web' }))).toBe('validation')
    status = 429
    expect(await code(services.ratings.rate({ score: 3, source: 'prompt', via: 'web' }))).toBe('rate_limited')
  })

  it('6 · admin routes: filters and period in the query, cursor from X-Next-Cursor', async () => {
    const { services, calls } = fakeApi((c) => {
      if (c.url.startsWith('/api/admin/ratings/summary')) return { json: { average: 4.2, people: 1, ratings: 1, withReview: 0, byScore: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 0 }, byDay: [] } }
      if (c.url.startsWith('/api/admin/ratings')) return { json: [RATING], headers: c.url.includes('cursor=') ? {} : { 'X-Next-Cursor': 'abc' } }
      return { json: [RATING] }
    })
    const first = await services.admin.ratings({ score: 1, via: 'app', withReview: true, period: 7 })
    expect(first).toEqual({ items: [RATING], nextCursor: 'abc' })
    const last = await services.admin.ratings({ period: { from: '2026-11-01', to: '2026-11-30' }, cursor: 'abc' })
    expect(last.nextCursor).toBeNull()
    expect((await services.admin.ratingSummary(30)).average).toBe(4.2)
    expect(await services.admin.userRatings('u 1')).toEqual([RATING])
    expect(calls.map(c => `${c.method} ${c.url}`)).toEqual([
      'GET /api/admin/ratings?score=1&via=app&withReview=1&days=7',
      'GET /api/admin/ratings?from=2026-11-01&to=2026-11-30&cursor=abc',
      'GET /api/admin/ratings/summary?days=30',
      'GET /api/admin/users/u%201/ratings',
    ])
  })
})
