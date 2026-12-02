/**
 * Rehearsal session (US5, T060–T066): loads the script at its saved reading position, saves the position (every 5 s
 * while playing, on pause, a second after stepping), logs practice runs (feature 007), saves reading settings, and
 * opens the recovery view (6:79 → 6:80) when the position can't be saved.
 */
import type { Ref } from 'vue'
import type { ReadingSettings, TextDirection } from '~/services/types'

export function useRehearsalSession(opts: {
  scriptId: Ref<string>
  studio: ReturnType<typeof useStudioReader>
  /** Runs when the recovery view opens (the settings panel closes). */
  onRecovery: () => void
}) {
  const { t } = useI18n()
  const { show } = useToast()
  const errorText = useErrorText()
  const link = useLinkStore()
  const { reader, engine, settings } = opts.studio

  // Feature 007: each finished run (10 s or more) is logged as practice in the background; driven from a linked phone
  // it counts as `phone`. Manual mode has no playing state, so each step is activity.
  const practice = usePracticeRun({
    scriptId: () => reader.script?.id ?? null,
    playing: engine.playing,
    ended: engine.ended,
    via: () => (link.status === 'connected' ? 'phone' : 'web'),
  })
  watch(() => engine.paragraph.value, () => {
    if (settings.value.mode === 'manual' && reader.status === 'ready') practice.touch()
  })

  // ---------- load ----------
  /** Feature 008: this script is reading in the floating window, which owns the position while it is open. */
  const floating = useFloatingSession()
  const floatHere = () => !!floating.value?.active.value && floating.value.scriptId.value === opts.scriptId.value

  async function load() {
    const f = floating.value
    if (f?.active.value) {
      // Same script: attach to the window (the store already holds it); another script: the window ends first.
      if (floatHere() && reader.script?.id === opts.scriptId.value) {
        engine.stop()
        engine.seek(f.engine.progress.value)
        return
      }
      f.end()
    }
    await reader.load(opts.scriptId.value)
    engine.stop()
    engine.seek(positionToProgress(engine.timeline.value, reader.script?.lastPosition))
    // Feature 004: a phone linked to this script before a reload reconnects to the studio without a new code.
    if (reader.status === 'ready') void link.resume(opts.scriptId.value)
  }
  onMounted(load)
  watch(opts.scriptId, load)
  // Roles swapped: the app reads, so this page's own reader stays paused.
  watch(() => link.studioIsRemote, (on) => { if (on) engine.stop() })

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
  watch(() => reader.settingsError, (v) => {
    if (v) show(t('reader.settings.saveFailed'), 'error', 6000)
  })

  // ---------- position saving (every 5 s while playing, on pause, after stepping) ----------
  const position = computed(() => progressToPosition(engine.timeline.value, engine.progress.value))
  function savePosition() {
    if (reader.status !== 'ready' || !reader.paragraphs.length || floatHere()) return
    void reader.savePosition(position.value)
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

  // ---------- recovery (6:79 / 6:80) ----------
  const recoveryOpen = ref(false)
  const recoveryView = ref<'notice' | 'choose'>('notice')
  let recoveryDismissed = false
  watch(() => reader.positionError, (failed) => {
    if (!failed) {
      recoveryDismissed = false
      return
    }
    if (recoveryDismissed) return
    engine.stop()
    opts.onRecovery()
    recoveryView.value = 'notice'
    recoveryOpen.value = true
  })
  function resume() {
    recoveryOpen.value = false
    recoveryDismissed = true
  }
  function choose(i: number) {
    engine.goTo(i)
    resume()
  }
  function closeReader(to: string) {
    recoveryOpen.value = false
    recoveryDismissed = true
    navigateTo(to)
  }

  onBeforeRouteLeave(() => {
    engine.stop()
    savePosition()
    reader.flushSettings()
  })
  onBeforeUnmount(() => {
    reader.flushSettings()
  })

  return { load, updateSettings, setDirection, recoveryOpen, recoveryView, resume, choose, closeReader }
}
