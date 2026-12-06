import { reactive, readonly } from 'vue'
import type { RatingPort } from '~/services/ports'
import type { Rating, RatingPrompt, RatingSource } from '~/services/types'

/**
 * Feature 010: when the rating card shows. It asks after every saved take until the person has rated once (owner's
 * decision, 2026-12-06): the API answers whether they have, and this decides where and when the card appears, so it
 * never lands on a reading or recording surface (constitution V).
 */

/**
 * The only pages the card may appear on by itself: the library index pages and a take's details page (where a saved
 * take lands).
 */
const PROMPT_ROUTES = ['/app/scripts', '/app/recordings', '/app/settings']
export const isPromptRoute = (path: string) => {
  const p = path.replace(/\/+$/, '') || '/'
  return PROMPT_ROUTES.includes(p) || /^\/app\/recordings\/[^/]+$/.test(p)
}

/** After landing on the page, the card waits a moment so the "take saved" toast and the page come first. */
export const PROMPT_SETTLE_MS = 1500

export interface RatingPromptDeps {
  port: Pick<RatingPort, 'prompt' | 'asked' | 'dismiss'>
  /** The `ratings.prompt` flag: off means no card and no menu entry. */
  flag: () => boolean
  now?: () => number
  setTimer?: (cb: () => void, ms: number) => unknown
  clearTimer?: (id: unknown) => void
}

export interface RatingPromptState {
  visible: boolean
  source: RatingSource
  latest: RatingPrompt['latest']
}

/**
 * A take was saved and the card hasn't had its chance yet. Kept outside the controller: the record page may be the
 * first page of the visit, before the studio layout has created the controller.
 */
let takePending = false

export function createRatingPrompt(deps: RatingPromptDeps) {
  const now = deps.now ?? Date.now
  const setTimer = deps.setTimer ?? ((cb: () => void, ms: number) => setTimeout(cb, ms))
  const clearTimer = deps.clearTimer ?? ((id: unknown) => clearTimeout(id as ReturnType<typeof setTimeout>))

  const state = reactive<RatingPromptState>({ visible: false, source: 'prompt', latest: null })
  let loaded = false
  let loading: Promise<boolean> | null = null
  let path = ''
  let arrivedAt = 0
  let timer: unknown = null

  /** Asks the API; resolves to "may ask". A failed read stays silent (no card this time). */
  function read(): Promise<boolean> {
    loading ??= deps.port.prompt()
      .then((p) => {
        state.latest = p.latest
        loaded = true
        return p.eligible
      })
      .catch(() => false)
      .finally(() => (loading = null))
    return loading
  }

  function cancelTimer() {
    if (timer !== null) clearTimer(timer)
    timer = null
  }

  /** On a library page after a saved take: wait for the page to settle, then ask the API and show. */
  function check() {
    cancelTimer()
    // The flag may still be loading: the take stays pending, and the flag's watcher checks again.
    if (!takePending || state.visible || !isPromptRoute(path) || !deps.flag()) return
    const wait = arrivedAt + PROMPT_SETTLE_MS - now()
    if (wait > 0) {
      timer = setTimer(check, wait)
      return
    }
    takePending = false
    const at = path
    void read().then((eligible) => {
      if (!eligible || state.visible || path !== at) return
      state.source = 'prompt'
      state.visible = true
    })
  }

  return {
    state: readonly(state),
    /** The route changed. */
    navigate(to: string) {
      path = to
      arrivedAt = now()
      if (!isPromptRoute(to)) {
        cancelTimer()
        // Leaving the library hides an unanswered prompt quietly: it was asked, but not dismissed.
        if (state.visible && state.source === 'prompt') state.visible = false
        return
      }
      check()
    },
    /** A take was saved: the next library page (normally Recordings, where the studio goes) may ask. */
    takeSaved() {
      takePending = true
      check()
    },
    /** The card is on screen (source prompt only): reported for the API's records. */
    rendered() {
      if (state.source === 'prompt') void deps.port.asked().catch(() => {})
    },
    /** "Rate Tilw" from the menu: at any time, prefilled with the latest rating. */
    async open(source: RatingSource = 'menu') {
      if (!loaded) await read()
      state.source = source
      state.visible = true
    },
    /** Not now, or closed before rating. The next saved take asks again. */
    dismiss() {
      if (!state.visible) return
      state.visible = false
      if (state.source === 'prompt') void deps.port.dismiss().catch(() => {})
    },
    /** Closed after the thanks. */
    close() {
      state.visible = false
    },
    sent(r: Rating) {
      state.latest = { score: r.score, review: r.review, createdAt: r.createdAt }
    },
    stop() {
      cancelTimer()
    },
  }
}

export type RatingPromptController = ReturnType<typeof createRatingPrompt>

let shared: RatingPromptController | null = null

/** A take was saved (from the record session, outside the studio layout). */
export function ratingAfterTake() {
  takePending = true
  shared?.takeSaved()
}

/** Tests: forget the shared controller and any pending take. */
export function resetRatingPrompt() {
  shared?.stop()
  shared = null
  takePending = false
}

/**
 * The card's shared state, plus `open('menu')`, `dismiss()`, `close()` and `sent()`. Called with `{ host: true }`
 * once, by the studio layout: that call follows the route, so the card can appear after a saved take.
 */
export function useRatingPrompt(opts: { host?: boolean } = {}) {
  const settings = usePublicSettings()
  if (!shared) {
    const services = useServices()
    shared = createRatingPrompt({
      port: services.ratings,
      flag: () => settings.flag('ratings.prompt'),
    })
  }
  const prompt = shared
  if (opts.host && import.meta.client) {
    const route = useRoute()
    watch(() => route.path, p => prompt.navigate(p), { immediate: true })
    // The flag arrives with the public settings: a take saved before then is checked once it is known.
    watch(() => settings.flag('ratings.prompt'), on => on && prompt.navigate(route.path))
    onBeforeUnmount(() => prompt.stop())
  }
  return {
    state: prompt.state,
    enabled: computed(() => settings.flag('ratings.prompt')),
    open: prompt.open,
    dismiss: prompt.dismiss,
    close: prompt.close,
    sent: prompt.sent,
    rendered: prompt.rendered,
  }
}
