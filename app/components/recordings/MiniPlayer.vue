<script setup lang="ts">
/**
 * Floating mini player (YouTube-style), mounted once in app.vue. A dark stage card with the take's details, a
 * copper play button, back/forward 10s and a seek line; a video take also shows the picture. The person can grab
 * the card anywhere outside its controls and drop it anywhere on the screen (mouse or touch); the grip button
 * also moves it with the arrow keys. The position is kept in this browser and stays inside the window when it
 * resizes. It hides (and pauses) outside the studio and while rehearsing or recording.
 */
const { t } = useI18n()
const player = usePlayerStore()
const auth = useAuthStore()
const route = useRoute()
const num = useTakeNumber()

const take = computed(() => player.take)
const isVideo = computed(() => take.value?.kind === 'video')
const allowed = computed(() => route.path.startsWith('/app') && !/\/(record|rehearse)(\/|$)/.test(route.path))
const visible = computed(() => !!take.value && allowed.value)

watch(allowed, (ok) => {
  if (!ok) player.pause()
})
watch(() => auth.user?.id, (id) => {
  if (!id) player.close()
})

// ---------- media ----------
const media = ref<HTMLVideoElement>()
watch(media, (m) => {
  player.el = m ?? null
}, { immediate: true })
onBeforeUnmount(() => {
  player.el = null
})

function applyPending() {
  const m = media.value
  const p = player.pending
  if (!m || !p) return
  player.pending = null
  if (p.at > 0) {
    m.currentTime = Math.min(p.at, player.duration || p.at)
    player.current = m.currentTime
  }
  if (p.autoplay) void m.play().catch(() => {})
}

function onMeta() {
  const m = media.value
  if (!m) return
  if (Number.isFinite(m.duration)) {
    player.duration = m.duration
    player.seekable = true
    applyPending()
    return
  }
  // MediaRecorder WebM files have no duration: make Chrome scan the file once (same as TakePlayer).
  const fix = () => {
    m.removeEventListener('timeupdate', fix)
    if (Number.isFinite(m.duration)) {
      player.duration = m.duration
      player.seekable = true
    }
    m.currentTime = 0
    applyPending()
  }
  m.addEventListener('timeupdate', fix)
  m.currentTime = 1e101
}
function onTime() {
  // Ignore the duration scan's jump to the end.
  if (!player.seekable && player.pending) return
  player.current = media.value?.currentTime ?? 0
}

const pct = computed(() => (player.duration ? Math.min(1, player.current / player.duration) : 0))
const fmt = (s: number) => formatDuration(s * 1000)
const meta = computed(() => {
  const x = take.value
  if (!x) return ''
  const kind = x.kind === 'video' ? t('recordings.video') : t('recordings.audio')
  return [x.driveOnly ? null : t('recordings.take', { n: num(x.number) }), x.label, kind].filter(Boolean).join('  ·  ')
})

// Lock-screen / headset controls.
watch(take, (x) => {
  if (!import.meta.client || !('mediaSession' in navigator) || !x) return
  navigator.mediaSession.metadata = new MediaMetadata({ title: x.scriptTitle, artist: meta.value, album: 'tilwprompter' })
  navigator.mediaSession.setActionHandler('play', () => player.resume())
  navigator.mediaSession.setActionHandler('pause', () => player.pause())
  navigator.mediaSession.setActionHandler('seekbackward', () => player.skip(-10))
  navigator.mediaSession.setActionHandler('seekforward', () => player.skip(10))
})

// ---------- drag anywhere ----------
const KEY = 'tilw.miniPlayer.pos'
const GAP = 12
const card = ref<HTMLElement>()
const { width: cw, height: ch } = useElementSize(card, undefined, { box: 'border-box' })
const { width: vw, height: vh } = useWindowSize()
const pos = ref<{ x: number; y: number } | null>(null)
const dragging = ref(false)
let start: { id: number; px: number; py: number; x: number; y: number } | null = null
let moved = false
let swallowClick = false

function clamp(p: { x: number; y: number }) {
  const maxX = Math.max(GAP, vw.value - cw.value - GAP)
  const maxY = Math.max(GAP, vh.value - ch.value - GAP)
  return { x: Math.round(Math.min(Math.max(p.x, GAP), maxX)), y: Math.round(Math.min(Math.max(p.y, GAP), maxY)) }
}
function fallback() {
  const rtl = document.documentElement.dir === 'rtl'
  const phone = vw.value <= 760
  // Bottom, at the end of the reading direction, clear of the phone tab bar.
  return { x: rtl ? GAP + 8 : vw.value - cw.value - GAP - 8, y: vh.value - ch.value - (phone ? 92 : GAP + 12) }
}
function save() {
  try {
    localStorage.setItem(KEY, JSON.stringify(pos.value))
  } catch { /* private mode */ }
}
function restore(): { x: number; y: number } | null {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    return p && Number.isFinite(p.x) && Number.isFinite(p.y) ? p : null
  } catch {
    return null
  }
}

// Place once the card has a size, and keep it on screen when the window or the card changes size.
watch([cw, ch, vw, vh], () => {
  if (!cw.value || !ch.value) return
  pos.value = clamp(pos.value ?? restore() ?? fallback())
})

function onDown(e: PointerEvent) {
  if (e.button !== 0 || !pos.value) return
  if ((e.target as HTMLElement).closest('a, input, button:not(.mini-player__grip)')) return
  start = { id: e.pointerId, px: e.clientX, py: e.clientY, x: pos.value.x, y: pos.value.y }
  moved = false
}
useEventListener(window, 'pointermove', (e: PointerEvent) => {
  if (!start || e.pointerId !== start.id) return
  const dx = e.clientX - start.px
  const dy = e.clientY - start.py
  if (!moved && Math.hypot(dx, dy) < 5) return
  moved = true
  dragging.value = true
  e.preventDefault()
  pos.value = clamp({ x: start.x + dx, y: start.y + dy })
})
function onUp(e: PointerEvent) {
  if (!start || e.pointerId !== start.id) return
  start = null
  dragging.value = false
  if (moved) {
    save()
    swallowClick = true
    setTimeout(() => (swallowClick = false), 0)
  }
}
useEventListener(window, 'pointerup', onUp)
useEventListener(window, 'pointercancel', onUp)

function onScreenClick() {
  if (swallowClick) return
  player.toggle()
}

function onGripKey(e: KeyboardEvent) {
  if (!pos.value) return
  const step = e.shiftKey ? 96 : 24
  const d = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key]
  if (!d) return
  e.preventDefault()
  pos.value = clamp({ x: pos.value.x + d[0]!, y: pos.value.y + d[1]! })
  save()
}

const style = computed(() => (pos.value ? { transform: `translate3d(${pos.value.x}px, ${pos.value.y}px, 0)` } : { visibility: 'hidden' as const }))
</script>

<template>
  <div
    v-show="visible"
    ref="card"
    class="mini-player"
    :class="[take ? `mini-player--${take.kind}` : null, { 'is-dragging': dragging }]"
    :style="style"
    role="region"
    :aria-label="t('player.region')"
    data-testid="mini-player"
    @pointerdown="onDown"
  >
    <div v-show="isVideo" class="mini-player__screen" @click="onScreenClick">
      <video
        ref="media"
        class="mini-player__video"
        :src="player.src ?? undefined"
        playsinline
        preload="metadata"
        @loadedmetadata="onMeta"
        @play="player.playing = true"
        @pause="player.playing = false"
        @ended="player.playing = false"
        @timeupdate="onTime"
      />
      <span v-if="!player.playing && player.status === 'ready'" class="mini-player__big-play" aria-hidden="true"><UiGlyph name="play" :size="26" /></span>
    </div>

    <div v-if="take" class="mini-player__body">
      <div class="mini-player__top">
        <small class="mini-player__meta">{{ meta }}</small>
        <button type="button" class="mini-player__grip" :aria-label="t('player.move')" @keydown="onGripKey"><i class="mini-player__grip-bar" /></button>
        <span class="mini-player__actions ui-actions ui-actions--nowrap">
          <NuxtLink :to="`/app/recordings/${take.id}`" class="mini-player__icon-btn" :aria-label="t('player.open')" :title="t('player.open')">
            <UiGlyph name="expand" :size="16" />
          </NuxtLink>
          <button type="button" class="mini-player__icon-btn" :aria-label="t('player.close')" :title="t('player.close')" data-testid="mini-close" @click="player.close()">
            <UiGlyph name="close" :size="16" />
          </button>
        </span>
      </div>

      <div class="mini-player__row">
        <b class="mini-player__title">{{ take.scriptTitle }}</b>
        <div class="mini-player__controls" dir="ltr">
          <button type="button" class="mini-player__icon-btn mini-player__skip" :aria-label="t('player.back10')" :title="t('player.back10')" :disabled="player.status !== 'ready'" @click="player.skip(-10)">
            <UiGlyph name="rewind" :size="18" />
          </button>
          <button
            type="button"
            class="mini-player__play"
            :aria-label="player.playing ? t('recordings.pause') : t('recordings.play')"
            :disabled="player.status !== 'ready'"
            data-testid="mini-toggle"
            @click="player.toggle()"
          >
            <LazyLogoMotion v-if="player.status === 'loading'" motion="load" surface="current" :width="24" />
            <UiGlyph v-else :name="player.playing ? 'pause' : 'play'" :size="22" />
          </button>
          <button type="button" class="mini-player__icon-btn mini-player__skip mini-player__skip--fwd" :aria-label="t('player.fwd10')" :title="t('player.fwd10')" :disabled="player.status !== 'ready'" @click="player.skip(10)">
            <UiGlyph name="rewind" :size="18" />
          </button>
        </div>
      </div>

      <p v-if="player.status === 'error'" class="mini-player__error" role="alert">{{ t('player.failed') }}</p>
      <div v-else class="mini-player__progress" dir="ltr">
        <span class="mini-player__time">{{ fmt(player.current) }}</span>
        <input
          class="mini-player__seek"
          type="range"
          min="0"
          :max="player.duration"
          step="0.1"
          :value="player.current"
          :style="{ '--p': `${pct * 100}%` }"
          :disabled="!player.seekable"
          :aria-label="t('recordings.position')"
          :aria-valuetext="`${fmt(player.current)} / ${fmt(player.duration)}`"
          @input="player.seek(Number(($event.target as HTMLInputElement).value))"
        >
        <span class="mini-player__time">{{ fmt(player.duration) }}</span>
      </div>
    </div>
  </div>
</template>
