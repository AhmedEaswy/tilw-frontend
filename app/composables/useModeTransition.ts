/**
 * Moves between the train and record pages in one smooth change instead of a blink through an empty page: the browser
 * keeps showing the page being left until the next one has its script, then cross-fades the two while the switch's
 * filled part slides over (studio/mode-switch.css). Browsers without view transitions, and people who asked for reduced
 * motion, get a plain navigation.
 */
const PAGE_MS = 600
const SCRIPT_MS = 700

export function useModeTransition() {
  const nuxt = useNuxtApp()
  const router = useRouter()
  const reader = useReaderStore()
  const reduced = usePreferredReducedMotion()

  return async function go(to: string) {
    const page = router.resolve(to)
    const navigate = () => router.replace(page)
    if (!document.startViewTransition || reduced.value === 'reduce') return void navigate()
    // The page's code first: nothing on screen can move while the transition waits.
    await preloadRouteComponents(page.fullPath).catch(() => {})
    const transition = document.startViewTransition(async () => {
      const shown = new Promise<void>((resolve) => {
        const off = nuxt.hook('page:finish', () => { off(); resolve() })
        setTimeout(() => { off(); resolve() }, PAGE_MS)
      })
      // A failed result: a leave guard kept the person here.
      if (await navigate()) return
      await shown
      await until(() => reader.status).toMatch(s => s !== 'idle' && s !== 'loading', { timeout: SCRIPT_MS })
      await nextTick()
    })
    // Skipped (the tab was hidden, or another one started): the navigation itself still went through.
    transition.ready.catch(() => {})
    transition.finished.catch(() => {})
  }
}
