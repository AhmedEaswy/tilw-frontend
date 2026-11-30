/**
 * Recording studio setup (US6): camera / microphone choice, the live preview and its level meter, and the setup copy
 * for each state (before permission, ready, denied, unavailable). Devices are requested only from `enable`
 * (constitution IV). A device lost during setup closes the preview with a toast; during a take the recorder handles it.
 */
import type { MediaKind, MediaState } from '~/composables/useMediaDevices'

export type DeviceProblem = 'denied' | 'unavailable' | 'error'

export function deviceProblem(state: MediaState): DeviceProblem | null {
  return state === 'denied' || state === 'unavailable' || state === 'error' ? state : null
}

/** i18n keys for the setup heading and lede (pure). */
export function setupCopyKeys(s: { problem: DeviceProblem | null; kind: MediaKind; live: boolean; supported: boolean }) {
  const video = s.kind === 'video'
  const heading = s.problem === 'denied'
    ? (video ? 'studio.deniedVideo' : 'studio.deniedAudio')
    : s.problem
      ? 'studio.problemTitle'
      : (video ? 'studio.videoHeading' : 'studio.audioHeading')
  const lede = s.problem === 'denied'
    ? 'studio.deniedLede'
    : s.problem === 'unavailable'
      ? (s.supported ? 'studio.unavailable' : 'studio.unsupported')
      : s.problem === 'error'
        ? 'studio.errorGeneric'
        : s.live
          ? (video ? 'studio.videoReady' : 'studio.audioReady')
          : (video ? 'studio.videoLede' : 'studio.audioLede')
  return { heading, lede }
}

export function useRecordDevices(opts: { inSetup: () => boolean }) {
  const { t } = useI18n()
  const { show } = useToast()
  const takes = useTakesStore()

  const media = useMediaDevices({
    onLost: () => {
      if (opts.inSetup()) {
        media.stop()
        show(t('studio.deviceLost'), 'error')
      }
    },
  })
  const { level, history } = useLevelMeter(media.stream)
  /** Switching type while the preview is live restarts it with the other devices. */
  const kind = computed({
    get: () => media.kind.value,
    set: (k: MediaKind) => {
      if (k === media.kind.value) return
      const wasLive = media.state.value === 'ready'
      media.stop()
      media.kind.value = k
      media.state.value = 'idle'
      if (wasLive) void media.start(k)
    },
  })
  const live = computed(() => media.state.value === 'ready' && !!media.stream.value)
  const problem = computed(() => deviceProblem(media.state.value))
  const requesting = computed(() => media.state.value === 'requesting')
  const modeOptions = computed(() => [
    { value: 'video' as const, label: t('studio.video'), icon: 'video' as const },
    { value: 'audio' as const, label: t('studio.audio'), icon: 'mic' as const },
  ])
  const copy = computed(() => {
    const k = setupCopyKeys({ problem: problem.value, kind: kind.value, live: live.value, supported: media.supported.value })
    return { heading: t(k.heading), lede: t(k.lede) }
  })

  async function enable() {
    const ok = await media.start(kind.value)
    if (ok) void takes.refreshEstimate()
  }
  function closePreview() {
    media.stop()
  }

  return { media, level, history, kind, live, problem, requesting, modeOptions, copy, enable, closePreview }
}
