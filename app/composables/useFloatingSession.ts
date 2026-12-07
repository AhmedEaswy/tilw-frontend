/**
 * Feature 008: the floating prompter as an app-wide session, so it keeps reading while the creator moves to other pages.
 * FloatingHost (mounted once in app.vue) creates it with `createFloatingSession()`; pages reach it with
 * `useFloatingSession()`. It owns its own reader engine (with voice follow) on the shared reader store, saves the reading
 * position like the rehearsal does, and drives playback from the floating window's frames.
 *
 * The reader store holds one script, so the session and a reading page can't hold two: Rehearse for the same script
 * attaches to the session (its stage says "reading in the floating window"); Rehearse for another script, or Record,
 * ends the session first (`end()`), saving its position.
 */
import type { Ref } from 'vue'
import type { ReadingSettings, TextDirection } from '~/services/types'

export type FloatMenuView = 'main' | 'mode' | 'direction' | 'countdown'

function create() {
  const { t } = useI18n()
  const { show } = useToast()
  const errorText = useErrorText()
  const reader = useReaderStore()
  const float = useFloatingPrompter({ title: () => `${reader.script?.title ?? ''} · tilwprompter` })
  const studio = useStudioReader({ floating: float.win })
  const { engine, settings } = studio
  const style = useFloatStyle()

  /** The script the window reads, while it is open. */
  const scriptId = ref<string | null>(null)
  const active = computed(() => float.open.value && scriptId.value !== null)

  // ---------- the settings menu (design S3 "Quick panel + more") ----------
  // Spec 011: the menu no longer grows the window. A browser's floating window can't draw outside its edges, so the
  // menu overlays the window and scrolls when the window is short.
  const menuOpen = ref(false)
  const menuView = ref<FloatMenuView>('main')

  function toggleMenu() {
    if (menuOpen.value) return closeMenu()
    menuView.value = 'main'
    menuOpen.value = true
  }
  function closeMenu() {
    if (!menuOpen.value) return
    menuOpen.value = false
    menuView.value = 'main'
  }

  // ---------- spec 011: opacity, the share note, and the record bar docked in the window ----------
  const opacity = useFloatOpacity()
  /** The "Visible when sharing" note (its button moves to the record bar when the bar is attached). */
  const shareOpen = ref(false)
  /** Where the record bar is teleported to, inside the window, during a screen take. */
  const dockEl = shallowRef<HTMLElement | null>(null)
  /** A screen take is running with the prompter (and its record bar) in this window. */
  const recording = ref(false)

  /** Switching the look closes the menu and resizes the window to the new look's size (from the click in it). */
  async function setStyle(next: FloatStyle) {
    if (next === style.value) return
    style.value = next
    menuOpen.value = false
    menuView.value = 'main'
    await float.resizeTo(FLOAT_SIZES[next])
  }

  // ---------- settings ----------
  function updateSettings(patch: Partial<ReadingSettings>) {
    reader.updateSettings(patch)
  }
  async function setDirection(d: TextDirection) {
    try {
      await reader.setDirection(d)
    } catch (e) {
      show(`${t('reader.settings.directionFailed')} ${errorText(e)}`, 'error')
    }
  }

  // ---------- position saving (as the rehearsal: every 5 s while playing, on pause, after stepping) ----------
  function savePosition() {
    if (!active.value || reader.status !== 'ready' || !reader.paragraphs.length) return
    void reader.savePosition(progressToPosition(engine.timeline.value, engine.progress.value))
  }
  useIntervalFn(() => {
    if (engine.playing.value) savePosition()
  }, 5000)
  watch(engine.playing, (p) => {
    if (!p) savePosition()
  })
  watchDebounced(() => engine.paragraph.value, () => {
    if (!engine.playing.value) savePosition()
  }, { debounce: 1000 })

  // Practice runs count from the floating window too (feature 007).
  usePracticeRun({
    scriptId: () => (active.value ? scriptId.value : null),
    playing: engine.playing,
    ended: engine.ended,
    via: () => 'web',
  })

  // ---------- start / end ----------
  /**
   * Opens the window on a script. Call from a click: the window opens first (the browser needs the click), then the
   * script loads in it. `from` continues where a page left off; otherwise reading starts at the saved position.
   * `play` starts reading at once (with the countdown), as "Play in floating window" from the library does.
   */
  async function start(id: string, o: { from?: number; play?: boolean } = {}): Promise<boolean> {
    if (active.value && scriptId.value !== id) end()
    const opened = await float.openWindow(FLOAT_SIZES[style.value])
    if (!opened) {
      show(t('reader.float.failed'), 'error')
      return false
    }
    scriptId.value = id
    engine.stop()
    if (reader.script?.id !== id || reader.status !== 'ready') await reader.load(id)
    if (reader.status !== 'ready') {
      show(errorText(reader.loadError), 'error')
      end()
      return false
    }
    engine.seek(o.from ?? positionToProgress(engine.timeline.value, reader.script?.lastPosition))
    if (o.play && settings.value.mode === 'constant' && reader.paragraphs.length) engine.play()
    return true
  }

  /** Closes the window and saves where reading stopped. Returns that progress (Rehearse continues from it). */
  function end(): number {
    const at = engine.progress.value
    engine.stop()
    savePosition()
    reader.flushSettings()
    menuOpen.value = false
    shareOpen.value = false
    scriptId.value = null
    float.close()
    return at
  }

  // The user closed the window (or it closed with the tab).
  watch(float.open, (open) => {
    if (open || scriptId.value === null) return
    engine.stop()
    savePosition()
    reader.flushSettings()
    menuOpen.value = false
    shareOpen.value = false
    scriptId.value = null
  })

  // ---------- keys inside the window only (the pages keep their own) ----------
  useShortcuts(
    {
      toggle: () => (settings.value.mode === 'manual' ? engine.next() : engine.toggle()),
      next: () => engine.next(),
      prev: () => engine.prev(),
      escape: () => {
        if (menuView.value !== 'main') menuView.value = 'main'
        else closeMenu()
      },
      faster: () => settings.value.mode === 'constant' && updateSettings({ wpm: clampWpm(settings.value.wpm + WPM_STEP) }),
      slower: () => settings.value.mode === 'constant' && updateSettings({ wpm: clampWpm(settings.value.wpm - WPM_STEP) }),
    },
    { direction: studio.direction, enabled: active, alsoOn: float.win, main: false },
  )

  return {
    float,
    studio,
    engine,
    style,
    scriptId: readonly(scriptId) as Readonly<Ref<string | null>>,
    active,
    menuOpen,
    menuView,
    setMenuView: (v: FloatMenuView) => (menuView.value = v),
    toggleMenu,
    closeMenu,
    setStyle,
    opacity,
    shareOpen,
    dockEl,
    recording,
    setShareOpen: (v: boolean) => (shareOpen.value = v),
    setDock: (el: HTMLElement | null) => (dockEl.value = el),
    setOpacity: (v: number) => (opacity.value = v),
    updateSettings,
    setDirection,
    start,
    end,
  }
}

export type FloatingSession = ReturnType<typeof create>

const current = shallowRef<FloatingSession | null>(null)

/** FloatingHost only: creates the app's one session (in its component scope, so it lives as long as the app). */
export function createFloatingSession(): FloatingSession {
  const s = create()
  current.value = s
  onBeforeUnmount(() => {
    if (current.value === s) current.value = null
  })
  return s
}

/** The app's floating session, or null before FloatingHost has mounted (server, first paint). */
export function useFloatingSession(): Readonly<Ref<FloatingSession | null>> {
  return current
}
