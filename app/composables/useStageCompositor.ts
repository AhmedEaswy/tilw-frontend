/**
 * Screen share + camera (spec 011): merges the shared screen and the camera into one picture on a canvas, and mixes the
 * microphone with the screen's sound. The canvas stream is both the setup preview and what the take records, so the
 * preview shows exactly the file.
 *
 * Frames are driven by a tiny worker timer, not requestAnimationFrame: while a take runs the person usually looks at
 * another window or tab, and the browser pauses animation frames (and slows page timers) in a page it thinks is hidden.
 * Sources stay connected while hidden or muted, so switching them during a take never asks the browser again.
 */
import type { Ref } from 'vue'
import { composeRects, containIn, coverCrop, type ComposeOptions, type Rect } from '~/utils/screenLayout'

const FPS = 30
const BG = '#1c2c35'
const RIM = '#f7f2e9'

/** A worker that posts a message every `ms`; falls back to a page timer where workers are blocked. */
function makeTicker(onTick: () => void) {
  let worker: Worker | null = null
  let timer: ReturnType<typeof setInterval> | undefined
  let url = ''
  try {
    url = URL.createObjectURL(new Blob(['let t;onmessage=e=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data)}'], { type: 'text/javascript' }))
    worker = new Worker(url)
    worker.onmessage = onTick
  } catch {
    worker = null
  }
  return {
    start(ms: number) {
      if (worker) worker.postMessage(ms)
      else {
        clearInterval(timer)
        timer = setInterval(onTick, ms)
      }
    },
    stop() {
      worker?.postMessage(0)
      clearInterval(timer)
    },
    dispose() {
      worker?.terminate()
      clearInterval(timer)
      if (url) URL.revokeObjectURL(url)
    },
  }
}

function hiddenVideo(): HTMLVideoElement {
  const v = document.createElement('video')
  v.muted = true
  v.playsInline = true
  v.autoplay = true
  return v
}

function roundedPath(ctx: CanvasRenderingContext2D, r: Rect) {
  ctx.beginPath()
  if (typeof ctx.roundRect === 'function') ctx.roundRect(r.x, r.y, r.w, r.h, r.radius)
  else ctx.rect(r.x, r.y, r.w, r.h)
}

export function useStageCompositor(o: {
  screen: Ref<MediaStream | null>
  camera: Ref<MediaStream | null>
  mic: Ref<MediaStream | null>
  /** What the picture shows (a source can stay connected while hidden). */
  showScreen: Ref<boolean>
  showCamera: Ref<boolean>
  micOn: Ref<boolean>
  screenAudioOn: Ref<boolean>
  options: Ref<ComposeOptions>
}) {
  const width = 1920
  const height = 1080
  const output = shallowRef<MediaStream | null>(null)
  const running = ref(false)

  let canvas: HTMLCanvasElement | null = null
  let ctx: CanvasRenderingContext2D | null = null
  let screenVideo: HTMLVideoElement | null = null
  let cameraVideo: HTMLVideoElement | null = null
  let ticker: ReturnType<typeof makeTicker> | null = null

  // ---------- audio ----------
  let audio: AudioContext | null = null
  let dest: MediaStreamAudioDestinationNode | null = null
  const micGain = shallowRef<GainNode | null>(null)
  const screenGain = shallowRef<GainNode | null>(null)
  let micNode: MediaStreamAudioSourceNode | null = null
  let screenNode: MediaStreamAudioSourceNode | null = null

  function connect(stream: MediaStream | null, prev: MediaStreamAudioSourceNode | null, gain: GainNode | null) {
    prev?.disconnect()
    if (!audio || !gain || !stream?.getAudioTracks().length) return null
    const node = audio.createMediaStreamSource(stream)
    node.connect(gain)
    return node
  }

  function ensureAudio() {
    if (audio) return
    audio = new AudioContext()
    dest = audio.createMediaStreamDestination()
    micGain.value = audio.createGain()
    screenGain.value = audio.createGain()
    micGain.value.connect(dest)
    screenGain.value.connect(dest)
    micNode = connect(o.mic.value, null, micGain.value)
    screenNode = connect(o.screen.value, null, screenGain.value)
  }
  watch(o.mic, s => (micNode = connect(s, micNode, micGain.value)))
  watch(o.screen, s => (screenNode = connect(s, screenNode, screenGain.value)))
  watchEffect(() => {
    if (micGain.value) micGain.value.gain.value = o.micOn.value ? 1 : 0
    if (screenGain.value) screenGain.value.gain.value = o.screenAudioOn.value ? 1 : 0
  })

  // ---------- picture ----------
  function bind(v: HTMLVideoElement | null, s: MediaStream | null) {
    if (!v || v.srcObject === s) return
    v.srcObject = s
    if (s) void v.play().catch(() => {})
  }
  watch(o.screen, s => bind(screenVideo, s))
  watch(o.camera, s => bind(cameraVideo, s))

  function drawScreen(r: Rect, inset: boolean) {
    const v = screenVideo
    if (!ctx || !v || v.readyState < 2) return
    if (inset) {
      ctx.save()
      roundedPath(ctx, r)
      ctx.fillStyle = '#000'
      ctx.fill()
      ctx.clip()
    }
    const at = containIn(v.videoWidth, v.videoHeight, r)
    ctx.drawImage(v, at.x, at.y, at.w, at.h)
    if (inset) {
      ctx.restore()
      roundedPath(ctx, r)
      ctx.lineWidth = 4
      ctx.strokeStyle = RIM
      ctx.stroke()
    }
  }

  function drawCamera(r: Rect, framed: boolean) {
    const v = cameraVideo
    if (!ctx || !v || v.readyState < 2) return
    const crop = coverCrop(v.videoWidth, v.videoHeight, r)
    ctx.save()
    roundedPath(ctx, r)
    ctx.clip()
    ctx.drawImage(v, crop.sx, crop.sy, crop.sw, crop.sh, r.x, r.y, r.w, r.h)
    ctx.restore()
    if (framed) {
      roundedPath(ctx, r)
      ctx.lineWidth = 5
      ctx.strokeStyle = RIM
      ctx.stroke()
    }
  }

  function draw() {
    if (!ctx) return
    const screenOn = o.showScreen.value && !!o.screen.value
    const cameraOn = o.showCamera.value && !!o.camera.value
    const c = composeRects({ screen: screenOn, camera: cameraOn, ...o.options.value }, width, height)
    ctx.fillStyle = BG
    ctx.fillRect(0, 0, width, height)
    const both = screenOn && cameraOn
    const paint = (which: 'screen' | 'camera') => {
      if (which === 'screen' && c.screen) drawScreen(c.screen, both && o.options.value.layout === 'pip')
      if (which === 'camera' && c.camera) drawCamera(c.camera, both && o.options.value.layout === 'bubble')
    }
    paint(c.top === 'screen' ? 'camera' : 'screen')
    paint(c.top)
  }

  /** Starts drawing and returns the merged stream (picture + mixed sound). Call from a click (the sound needs one). */
  function start(): MediaStream | null {
    if (running.value && output.value) return output.value
    if (!canvas) {
      canvas = document.createElement('canvas')
      canvas.width = width
      canvas.height = height
      ctx = canvas.getContext('2d')
      screenVideo = hiddenVideo()
      cameraVideo = hiddenVideo()
      ticker = makeTicker(draw)
    }
    bind(screenVideo, o.screen.value)
    bind(cameraVideo, o.camera.value)
    ensureAudio()
    void audio?.resume().catch(() => {})
    const picture = canvas.captureStream(FPS)
    const tracks = [...picture.getVideoTracks(), ...(dest?.stream.getAudioTracks() ?? [])]
    output.value = new MediaStream(tracks)
    draw()
    ticker?.start(Math.round(1000 / FPS))
    running.value = true
    return output.value
  }

  function stop() {
    ticker?.stop()
    output.value?.getVideoTracks().forEach(t => t.stop())
    output.value = null
    running.value = false
  }

  onBeforeUnmount(() => {
    stop()
    ticker?.dispose()
    micNode?.disconnect()
    screenNode?.disconnect()
    void audio?.close().catch(() => {})
    if (screenVideo) screenVideo.srcObject = null
    if (cameraVideo) cameraVideo.srcObject = null
  })

  return { output, running, start, stop, width, height }
}
