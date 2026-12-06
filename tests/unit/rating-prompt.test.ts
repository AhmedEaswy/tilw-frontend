import { afterEach, describe, expect, it, vi } from 'vitest'
import { createRatingPrompt, isPromptRoute, PROMPT_SETTLE_MS, resetRatingPrompt } from '~/composables/useRatingPrompt'
import type { RatingPrompt } from '~/services/types'

// Feature 010: the card asks after every saved take until the person has rated once. The API answers "may ask";
// these rules keep the card off reading and recording pages, let the page settle first, and report "asked" only once
// the card is on screen.

function setup(opts: { eligible?: boolean; flag?: boolean; fail?: boolean } = {}) {
  let t = 1_000_000
  const timers: { at: number; cb: () => void; id: number }[] = []
  let nextId = 1
  let flag = opts.flag ?? true
  const answer: RatingPrompt = { eligible: opts.eligible ?? true, latest: null }
  const port = {
    prompt: vi.fn(() => (opts.fail ? Promise.reject(new Error('network')) : Promise.resolve({ ...answer }))),
    asked: vi.fn(() => Promise.resolve()),
    dismiss: vi.fn(() => Promise.resolve()),
  }
  const c = createRatingPrompt({
    port,
    flag: () => flag,
    now: () => t,
    setTimer: (cb, ms) => {
      const id = nextId++
      timers.push({ at: t + ms, cb, id })
      return id
    },
    clearTimer: (id) => {
      const i = timers.findIndex(x => x.id === id)
      if (i >= 0) timers.splice(i, 1)
    },
  })
  const flush = () => new Promise(r => setTimeout(r, 0))
  async function advance(ms: number) {
    t += ms
    for (;;) {
      const due = timers.filter(x => x.at <= t).sort((a, b) => a.at - b.at)[0]
      if (!due) break
      timers.splice(timers.indexOf(due), 1)
      due.cb()
    }
    await flush()
  }
  /** Saves a take on the record page and lands on its details page, as the studio does. */
  async function saveTake() {
    c.navigate('/app/scripts/s1/record')
    c.takeSaved()
    c.navigate('/app/recordings/t_1')
    await flush()
  }
  return { c, port, advance, saveTake, answer, setFlag: (on: boolean) => (flag = on) }
}

afterEach(() => resetRatingPrompt())

describe('isPromptRoute', () => {
  it('allows only the library index pages', () => {
    expect(isPromptRoute('/app/scripts')).toBe(true)
    expect(isPromptRoute('/app/recordings/')).toBe(true)
    expect(isPromptRoute('/app/settings')).toBe(true)
    expect(isPromptRoute('/app/recordings/t_1')).toBe(true)
    for (const p of ['/app/scripts/s1', '/app/scripts/s1/rehearse', '/app/scripts/s1/record', '/app/settings/account', '/remote', '/admin', '/admin/feedback', '/app/float']) {
      expect(isPromptRoute(p)).toBe(false)
    }
  })
})

describe('rating prompt', () => {
  it('asks only after a saved take: visiting library pages alone never asks', async () => {
    const s = setup()
    s.c.navigate('/app/scripts')
    await s.advance(60_000)
    s.c.navigate('/app/recordings')
    await s.advance(60_000)
    expect(s.port.prompt).not.toHaveBeenCalled()
    expect(s.c.state.visible).toBe(false)
  })

  it('after a saved take, shows on Recordings once the page settles, and reports asked only when rendered', async () => {
    const s = setup()
    await s.saveTake()
    expect(s.c.state.visible).toBe(false)
    await s.advance(PROMPT_SETTLE_MS - 10)
    expect(s.c.state.visible).toBe(false)
    await s.advance(20)
    expect(s.port.prompt).toHaveBeenCalledTimes(1)
    expect(s.c.state.visible).toBe(true)
    expect(s.c.state.source).toBe('prompt')
    expect(s.port.asked).not.toHaveBeenCalled()
    s.c.rendered()
    expect(s.port.asked).toHaveBeenCalledTimes(1)
  })

  it('asks again after every saved take, even after Not now', async () => {
    const s = setup()
    for (let i = 1; i <= 3; i++) {
      await s.saveTake()
      await s.advance(PROMPT_SETTLE_MS)
      expect(s.c.state.visible).toBe(true)
      s.c.dismiss()
      expect(s.c.state.visible).toBe(false)
      expect(s.port.dismiss).toHaveBeenCalledTimes(i)
      // Just browsing afterwards does not bring it back.
      s.c.navigate('/app/scripts')
      await s.advance(60_000)
      expect(s.c.state.visible).toBe(false)
    }
  })

  it('stops once the API says the person has rated', async () => {
    const s = setup({ eligible: false })
    await s.saveTake()
    await s.advance(PROMPT_SETTLE_MS)
    expect(s.port.prompt).toHaveBeenCalledTimes(1)
    expect(s.c.state.visible).toBe(false)
  })

  it('never shows on the record or rehearse pages; a take saved there waits for a library page', async () => {
    const s = setup()
    s.c.navigate('/app/scripts/s1/record')
    s.c.takeSaved()
    await s.advance(60_000)
    expect(s.c.state.visible).toBe(false)
    s.c.navigate('/app/scripts/s1/rehearse')
    await s.advance(60_000)
    expect(s.c.state.visible).toBe(false)
    s.c.navigate('/app/scripts')
    await s.advance(PROMPT_SETTLE_MS)
    expect(s.c.state.visible).toBe(true)
    // Leaving for a reading page hides the unanswered card without dismissing it.
    s.c.navigate('/app/scripts/s1/rehearse')
    expect(s.c.state.visible).toBe(false)
    expect(s.port.dismiss).not.toHaveBeenCalled()
  })

  it('a failed read stays silent', async () => {
    const s = setup({ fail: true })
    await s.saveTake()
    await s.advance(PROMPT_SETTLE_MS * 3)
    expect(s.c.state.visible).toBe(false)
  })

  it('waits for the flag: off means no read; once on, the pending take is checked', async () => {
    const s = setup({ flag: false })
    await s.saveTake()
    await s.advance(PROMPT_SETTLE_MS * 3)
    expect(s.port.prompt).not.toHaveBeenCalled()
    expect(s.c.state.visible).toBe(false)
    s.setFlag(true)
    s.c.navigate('/app/recordings')
    await s.advance(PROMPT_SETTLE_MS)
    expect(s.c.state.visible).toBe(true)
  })

  it('opens from the menu at any time, prefilled, without asked or dismiss', async () => {
    const s = setup({ eligible: false })
    s.answer.latest = { score: 4, review: 'ok', createdAt: '2026-12-01T00:00:00Z' }
    s.c.navigate('/app/settings/account')
    await s.c.open('menu')
    expect(s.c.state.visible).toBe(true)
    expect(s.c.state.source).toBe('menu')
    expect(s.c.state.latest?.score).toBe(4)
    s.c.rendered()
    s.c.dismiss()
    expect(s.port.asked).not.toHaveBeenCalled()
    expect(s.port.dismiss).not.toHaveBeenCalled()
  })

  it('after sending, the latest rating updates', async () => {
    const s = setup()
    await s.saveTake()
    await s.advance(PROMPT_SETTLE_MS)
    s.c.sent({ id: 'r1', score: 5, review: null, source: 'prompt', via: 'web', createdAt: '2026-12-06T00:00:00Z' })
    s.c.close()
    expect(s.c.state.latest?.score).toBe(5)
    expect(s.c.state.visible).toBe(false)
  })
})
