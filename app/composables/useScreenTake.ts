/**
 * Screen share + camera (spec 011): the record page's sources as layers. Screen (the browser's share picker), Camera
 * and Microphone (the existing device preview) and Screen audio, each switched on or off, plus how the camera sits on
 * the screen. With the screen on, the take records the merged canvas (useStageCompositor); without it, nothing changes
 * from the camera / audio take.
 *
 * Choices that are about the person's setup (mic and screen audio switches, the layout) are kept on this device.
 */
import type { ComputedRef, Ref, WritableComputedRef } from 'vue'
import type { MediaKind } from '~/composables/useMediaDevices'
import { DEFAULT_COMPOSE, parseCompose, type ComposeOptions } from '~/utils/screenLayout'

const COMPOSE_KEY = 'tilw:compose'
const SOURCES_KEY = 'tilw:sources'

function readJson(key: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}
function writeJson(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v))
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
}

export function useScreenTake(o: {
  media: ReturnType<typeof useMediaDevices>
  kind: WritableComputedRef<MediaKind>
  live: ComputedRef<boolean>
  /** The browser's own "Stop sharing" (during setup or a take). */
  onShareEnded: () => void
}) {
  const share = useScreenShare({ onEnded: () => o.onShareEnded() })

  const compose = ref<ComposeOptions>({ ...DEFAULT_COMPOSE })
  const micOn = ref(true)
  const screenAudioWanted = ref(true)
  onMounted(() => {
    compose.value = parseCompose(readJson(COMPOSE_KEY))
    const s = readJson(SOURCES_KEY) as { mic?: unknown; screenAudio?: unknown } | null
    if (s && typeof s.mic === 'boolean') micOn.value = s.mic
    if (s && typeof s.screenAudio === 'boolean') screenAudioWanted.value = s.screenAudio
  })
  watch(compose, v => writeJson(COMPOSE_KEY, v), { deep: true })
  watch([micOn, screenAudioWanted], () => writeJson(SOURCES_KEY, { mic: micOn.value, screenAudio: screenAudioWanted.value }))

  const screenOn = computed(() => !!share.stream.value)
  const cameraOn = computed(() => o.kind.value === 'video')
  /** Screen audio can be on only for a tab or the entire screen that came with sound. */
  const screenAudioAvailable = computed(() => screenOn.value && share.canCarryAudio.value && share.hasAudio.value)
  const screenAudioOn = computed(() => screenAudioAvailable.value && screenAudioWanted.value)

  // During a take the bar can hide a source from the picture without disconnecting it (no new browser prompt).
  const hideScreen = ref(false)
  const hideCamera = ref(false)
  const showScreen = computed(() => screenOn.value && !hideScreen.value)
  const showCamera = computed(() => cameraOn.value && o.live.value && !hideCamera.value)

  // A muted mic stays connected: its track is disabled, so the level meter and the file both go quiet.
  watchEffect(() => {
    o.media.stream.value?.getAudioTracks().forEach(t => (t.enabled = micOn.value))
  })

  const cameraStream = computed(() => (cameraOn.value ? o.media.stream.value : null))
  const compositor = useStageCompositor({
    screen: share.stream as Ref<MediaStream | null>,
    camera: cameraStream,
    mic: o.media.stream as Ref<MediaStream | null>,
    showScreen,
    showCamera,
    micOn,
    screenAudioOn,
    options: compose,
  })
  watch(screenOn, (on) => {
    if (!on) {
      compositor.stop()
      hideScreen.value = false
    }
  })

  /** The Screen layer's switch (a click). */
  async function toggleScreen() {
    if (screenOn.value) {
      share.stop()
      return
    }
    if (await share.pick()) compositor.start()
  }
  /** "Change" next to what is shared (a click). */
  async function changeScreen() {
    if (await share.pick()) compositor.start()
  }

  function toggleCamera() {
    o.kind.value = cameraOn.value ? 'audio' : 'video'
  }

  /** What the take records: the merged stream with the screen on, the devices' own stream otherwise. */
  function recording(): { stream: MediaStream | null; kind: MediaKind } {
    if (screenOn.value) return { stream: compositor.output.value ?? compositor.start(), kind: 'video' }
    return { stream: o.media.stream.value, kind: o.kind.value }
  }

  /** Something to record: the devices are live, or a screen is shared. */
  const ready = computed(() => o.live.value || screenOn.value)

  function setCompose(patch: Partial<ComposeOptions>) {
    compose.value = { ...compose.value, ...patch }
  }
  function setMic(on: boolean) {
    micOn.value = on
  }
  function setScreenAudio(on: boolean) {
    screenAudioWanted.value = on
  }
  /** The bar's switches during a take: show or hide a source in the picture. */
  function toggleShown(which: 'screen' | 'camera') {
    if (which === 'screen') hideScreen.value = !hideScreen.value
    else hideCamera.value = !hideCamera.value
  }

  function reset() {
    hideScreen.value = false
    hideCamera.value = false
  }

  return {
    share, compose, micOn, screenAudioWanted, screenOn, cameraOn, screenAudioAvailable, screenAudioOn,
    hideScreen, hideCamera, showScreen, showCamera, compositor, ready,
    toggleScreen, changeScreen, toggleCamera, recording, reset, setCompose, setMic, setScreenAudio, toggleShown,
  }
}

export type ScreenTake = ReturnType<typeof useScreenTake>
