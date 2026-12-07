/**
 * Screen share for a take (spec 011). The browser's own picker chooses a tab, a window or the entire screen; it must be
 * opened from a click. After the pick, `surface` says what was shared: a single window carries no sound, so "Screen
 * audio" is offered only for a tab or the screen. The person can end the share from the browser's own bar at any time:
 * `onEnded` reports it (setup turns the layer off; a take in progress stops and keeps what it has).
 */
import { shareSurface, surfaceCanCarryAudio, type ShareSurface } from '~/utils/screenLayout'

export type ShareState = 'idle' | 'requesting' | 'ready' | 'denied' | 'error'

/** getDisplayMedia exists on desktop browsers only (not on phones today). */
export function screenShareSupported(): boolean {
  return typeof navigator !== 'undefined' && !!navigator.mediaDevices && 'getDisplayMedia' in navigator.mediaDevices
}

export function useScreenShare(opts: { onEnded?: () => void } = {}) {
  const state = ref<ShareState>('idle')
  const stream = shallowRef<MediaStream | null>(null)
  const surface = ref<ShareSurface>('unknown')
  /** The shared tab's or window's name, when the browser gives one. */
  const label = ref('')
  const supported = ref(false)
  onMounted(() => (supported.value = screenShareSupported()))

  const hasAudio = computed(() => !!stream.value?.getAudioTracks().length)
  const canCarryAudio = computed(() => surfaceCanCarryAudio(surface.value))

  function release(s: MediaStream | null) {
    s?.getTracks().forEach((t) => {
      t.onended = null
      t.stop()
    })
  }

  function stop() {
    release(stream.value)
    stream.value = null
    surface.value = 'unknown'
    label.value = ''
    state.value = 'idle'
  }

  /** Opens the browser's share picker. Call from a click. Picking again replaces the current share. */
  async function pick(): Promise<boolean> {
    if (!screenShareSupported()) return false
    state.value = 'requesting'
    try {
      const options = {
        video: { frameRate: { ideal: 30 }, width: { ideal: 1920 }, height: { ideal: 1080 } },
        audio: true,
        // Chrome hints: keep the studio tab itself out of the list, offer system audio for whole-screen shares.
        selfBrowserSurface: 'exclude',
        systemAudio: 'include',
        surfaceSwitching: 'include',
      } as DisplayMediaStreamOptions
      const next = await navigator.mediaDevices.getDisplayMedia(options)
      release(stream.value)
      stream.value = next
      const video = next.getVideoTracks()[0]
      const settings = (video?.getSettings() ?? {}) as MediaTrackSettings & { displaySurface?: string }
      surface.value = shareSurface(settings.displaySurface)
      label.value = video?.label ?? ''
      // The browser's "Stop sharing" ends the video track.
      if (video) {
        video.onended = () => {
          if (stream.value !== next) return
          stream.value = null
          state.value = 'idle'
          surface.value = 'unknown'
          opts.onEnded?.()
        }
      }
      state.value = 'ready'
      return true
    } catch (e) {
      // Closing the picker without choosing is a NotAllowedError too: it isn't an error worth a message.
      const name = (e as DOMException)?.name
      state.value = name === 'NotAllowedError' ? (stream.value ? 'ready' : 'idle') : 'error'
      return false
    }
  }

  onBeforeUnmount(() => release(stream.value))

  return { state, stream, surface, label, supported, hasAudio, canCarryAudio, pick, stop }
}
