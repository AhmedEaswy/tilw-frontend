/**
 * The recording studio's take cycle (US6, T072–T076): setup → countdown → recording → saved.
 * Takes are saved to IndexedDB; a take that stops on its own (the plan's take length, device lost, storage full, the
 * tab hidden or the page left) is still saved (G8). A failed save keeps the file so it can still be downloaded (6:48).
 * Uploads wait while the studio counts down or records (constitution V); with auto sync a saved take queues on setup.
 */
import type { ComputedRef, Ref, WritableComputedRef } from 'vue'
import type { FinishedTake } from '~/composables/useRecorder'
import type { MediaKind } from '~/composables/useMediaDevices'
import type { ReaderEngine } from '~/composables/useReaderEngine'
import type { ReadingSettings } from '~/services/types'
import type { StopReason } from '~/utils/media'
import type { StudioPhase } from '~/utils/linkCommands'

/** The toast after a take is stored (pure): why it ended decides the words and the tone. */
export function savedToast(reason: StopReason, durationMs: number, number: number): {
  key: string
  params?: Record<string, number>
  /** For `studio.savedLimitN`: the length in whole minutes, named by the caller in its own words. */
  minutes?: number
  tone: 'success' | 'info'
} {
  const tone = reason === 'user' ? 'success' : 'info'
  if (reason === 'limit') return { key: 'studio.savedLimitN', minutes: Math.round(durationMs / 60_000), tone }
  if (reason === 'interrupted') return { key: 'studio.savedInterrupted', tone }
  if (reason === 'quota') return { key: 'studio.savedQuota', tone }
  return { key: 'studio.saved', params: { n: number }, tone }
}

export function useRecordSession(opts: {
  scriptId: Ref<string>
  media: ReturnType<typeof useMediaDevices>
  kind: WritableComputedRef<MediaKind>
  live: ComputedRef<boolean>
  engine: ReaderEngine
  settings: ComputedRef<ReadingSettings>
  limitMs: ComputedRef<number>
  minutesText: (n: number) => string
  /** Runs once the take is stored, before the page hands over to the take's details page (a linked phone sees "saved"). */
  afterSave: () => Promise<unknown>
  /**
   * Spec 011: a screen take records the merged picture and sound instead of the devices' own stream, and reads in the
   * floating window's engine. Called when the take begins.
   */
  takeSource?: () => { stream: MediaStream | null; kind: MediaKind; engine: ReaderEngine } | null
  /** Spec 011: a screen take goes on while the studio tab is hidden (the person is presenting another tab or app). */
  keepWhenHidden?: () => boolean
}) {
  const { t } = useI18n()
  const { show } = useToast()
  const reader = useReaderStore()
  const takes = useTakesStore()
  const plan = usePlanStore()
  const link = useLinkStore()
  const uploads = useUploadsStore()
  const storage = useStorageStore()
  const { media, kind, engine, settings } = opts

  const phase = ref<StudioPhase>('setup')
  const countdown = ref(0)
  let countdownTimer: ReturnType<typeof setInterval> | undefined
  const saving = ref(false)
  const takeStartedAt = ref<string | null>(null)
  const takeSaved = ref(false)
  /** What the running take records and reads with (spec 011: a screen take differs from the devices' own). */
  let takeKind: MediaKind = 'video'
  let takeEngine: ReaderEngine = engine
  /** A take whose save failed: kept here so it can still be downloaded. */
  const unsaved = shallowRef<{ blob: Blob; mimeType: string } | null>(null)

  const recorder = useRecorder({ onAutoStop: take => void keep(take) })

  // ---------- release 2: uploads wait while the studio counts down or records ----------
  onMounted(() => !storage.status && storage.load().catch(() => {}))
  const autoSync = computed(() => storage.linked && storage.syncMode === 'auto')
  // With Drive backup on, "never uploaded" would not be true.
  const helpNote = computed(() => t(storage.syncMode === 'off' ? 'studio.helpNote' : 'studio.helpNoteDrive'))
  watch(phase, p => (p === 'setup' ? uploads.resume() : uploads.pause()))
  onBeforeUnmount(() => uploads.resume())

  function startCountdown() {
    if (!opts.live.value || !plan.settled) return
    const sec = settings.value.countdownSec
    if (!sec) return beginTake()
    countdown.value = sec
    phase.value = 'countdown'
    countdownTimer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) {
        clearInterval(countdownTimer)
        void beginTake()
      }
    }, 1000)
  }
  function cancelCountdown() {
    clearInterval(countdownTimer)
    countdown.value = 0
    phase.value = 'setup'
  }

  async function beginTake() {
    const custom = opts.takeSource?.() ?? null
    const s = custom ? custom.stream : media.stream.value
    if (!s) return cancelCountdown()
    takeKind = custom?.kind ?? kind.value
    takeEngine = custom?.engine ?? engine
    const free = await takes.refreshEstimate()
    const ok = await recorder.start(s, takeKind, free, opts.limitMs.value)
    if (!ok) {
      phase.value = 'setup'
      show(t('studio.recordFailed'), 'error')
      return
    }
    phase.value = 'recording'
    takeStartedAt.value = new Date().toISOString()
    takeSaved.value = false
    takeEngine.seek(0)
    if (settings.value.mode === 'constant') takeEngine.play({ countdown: false })
  }

  async function stopTake() {
    if (saving.value) return
    const take = await recorder.stop('user')
    if (take) await keep(take)
  }

  async function keep(take: FinishedTake) {
    takeEngine.stop()
    // Feature 007: a take is a practice run with a recording (logged in the background, never blocking the save).
    logPractice({
      scriptId: opts.scriptId.value,
      startedAt: takeStartedAt.value ?? new Date(Date.now() - take.durationMs).toISOString(),
      durationMs: take.durationMs,
      recorded: true,
      via: link.status === 'connected' ? 'phone' : 'web',
    })
    saving.value = true
    try {
      if (!take.blob.size) throw new Error('empty')
      const meta = await takes.save({
        scriptId: opts.scriptId.value,
        scriptTitle: reader.script?.title ?? '',
        kind: takeKind,
        mimeType: take.mimeType,
        durationMs: take.durationMs,
        blob: take.blob,
        ...(take.reason === 'user' ? {} : { endedBy: take.reason }),
        // Feature 012: the take keeps the script it was read from, so its layout can be shown the same way later.
        ...(reader.script ? { script: { version: reader.script.version, body: reader.script.body, marks: [...reader.script.marks] } } : {}),
      })
      media.stop()
      phase.value = 'setup'
      takeSaved.value = true
      saving.value = false // stored: the phone may show "saved" now
      // Auto sync: the take starts uploading once the studio is back on setup (R2-6).
      if (autoSync.value) void uploads.enqueue(meta.id)
      // Feature 010: every saved take is a moment to ask for a rating (on its details page, until the person has rated).
      ratingAfterTake()
      const toast = savedToast(take.reason, take.durationMs, meta.number)
      const msg = toast.minutes !== undefined ? t(toast.key, { time: opts.minutesText(toast.minutes) }) : t(toast.key, toast.params ?? {})
      show(msg, toast.tone, 7000, undefined, toast.tone === 'success' ? 'top' : undefined)
      await opts.afterSave().catch(() => {})
      // The new take's details page, so the person can review it at once.
      await navigateTo(`/app/recordings/${encodeURIComponent(meta.id)}`)
    } catch {
      unsaved.value = { blob: take.blob, mimeType: take.mimeType }
      phase.value = 'setup'
    } finally {
      saving.value = false
    }
  }

  function downloadUnsaved() {
    const u = unsaved.value
    if (!u) return
    const name = takeFileName(reader.script?.title ?? '', takes.nextNumber(opts.scriptId.value), u.mimeType, t('studio.takeWord'))
    const url = URL.createObjectURL(u.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
    unsaved.value = null
  }

  // Hidden tab or leaving mid-take: stop and keep what was captured (G8).
  useEventListener(document, 'visibilitychange', () => {
    if (document.hidden && recorder.recording.value && !opts.keepWhenHidden?.()) void recorder.stop('interrupted').then(take => take && keep(take))
  })
  useEventListener(window, 'beforeunload', (e: BeforeUnloadEvent) => {
    if (recorder.recording.value || saving.value) e.preventDefault()
  })
  onBeforeRouteLeave(async () => {
    clearInterval(countdownTimer)
    if (recorder.recording.value) {
      const take = await recorder.stop('interrupted')
      if (take) await keep(take)
    }
    media.stop()
  })

  return {
    phase, countdown, saving, takeStartedAt, takeSaved, unsaved, recorder, autoSync, helpNote,
    startCountdown, cancelCountdown, stopTake, downloadUnsaved,
  }
}
