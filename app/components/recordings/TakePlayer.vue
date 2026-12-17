<script setup lang="ts">
/**
 * Plays the original file from this browser (6:46 video, 6:58 audio). Video: the picture with a control
 * strip (play, "تشغيل / إيقاف", clip length). Audio: microphone, waveform that fills as it plays, play
 * button, time and a seek line. Clicking the picture also plays or pauses.
 *
 * MediaRecorder WebM files don't carry a duration, so the take's measured length is used until the browser
 * works it out, and seeking is enabled once it does.
 */
import type { TakeMeta } from '~/services/takes'

const props = defineProps<{
  take: TakeMeta
  src: string | null
  /** Where to start once the file is ready (handed over from the mini player). */
  start?: { at: number; autoplay: boolean } | null
  /** The file isn't loaded yet (a Drive-only take): pressing play asks the page for it. */
  lazy?: boolean
  loading?: boolean
}>()
const emit = defineEmits<{ mini: []; load: [] }>()
const { t } = useI18n()
const el = ref<HTMLMediaElement>()
const playing = ref(false)
const current = ref(0)
const duration = ref(props.take.durationMs / 1000)
const seekable = ref(false)

watch(() => props.take.id, () => {
  playing.value = false
  current.value = 0
  duration.value = props.take.durationMs / 1000
  seekable.value = false
})

function onMeta() {
  const m = el.value
  if (!m) return
  if (Number.isFinite(m.duration)) {
    duration.value = m.duration
    seekable.value = true
    applyStart()
    return
  }
  // Force Chrome to scan the file once so the real duration (and seeking) becomes available.
  const fix = () => {
    m.removeEventListener('timeupdate', fix)
    if (Number.isFinite(m.duration)) {
      duration.value = m.duration
      seekable.value = true
    }
    m.currentTime = 0
    applyStart()
  }
  m.addEventListener('timeupdate', fix)
  m.currentTime = 1e101
}

let started: string | null = null
function applyStart() {
  const m = el.value
  const s = props.start
  if (!m || !s || started === props.src) return
  started = props.src
  if (s.at > 0) m.currentTime = Math.min(s.at, duration.value || s.at)
  current.value = m.currentTime
  if (s.autoplay) void m.play().catch(() => {})
}

function toggle() {
  const m = el.value
  if (!props.src && props.lazy) return emit('load')
  if (!m) return
  if (m.paused) void m.play().catch(() => {})
  else m.pause()
}
function seek(e: Event) {
  const m = el.value
  if (!m || !seekable.value) return
  m.currentTime = Number((e.target as HTMLInputElement).value)
}

const wave = computed(() => waveBars(props.take.id, 64))
const pct = computed(() => (duration.value ? Math.min(1, current.value / duration.value) : 0))
const fmt = (s: number) => formatDuration(s * 1000)
defineExpose({
  pause: () => el.value?.pause(),
  /** Position and play state, for handing the take to the mini player. */
  state: () => ({ at: el.value?.currentTime ?? current.value, playing: !!el.value && !el.value.paused }),
})
</script>

<template>
  <figure class="take-player" :class="`take-player--${take.kind}`">
    <div class="take-player__pic" @click="toggle">
      <video
        v-if="take.kind === 'video'"
        ref="el"
        class="take-player__video"
        :src="src ?? undefined"
        playsinline
        preload="metadata"
        @loadedmetadata="onMeta"
        @play="playing = true"
        @pause="playing = false"
        @ended="playing = false"
        @timeupdate="current = ($event.target as HTMLMediaElement).currentTime"
      />
      <template v-else>
        <audio
          ref="el"
          :src="src ?? undefined"
          preload="metadata"
          @loadedmetadata="onMeta"
          @play="playing = true"
          @pause="playing = false"
          @ended="playing = false"
          @timeupdate="current = ($event.target as HTMLMediaElement).currentTime"
        />
        <span class="take-player__mic" aria-hidden="true"><UiGlyph name="mic" :size="30" /></span>
        <span class="take-player__wave" aria-hidden="true">
          <i v-for="(h, i) in wave" :key="i" class="take-player__wave-bar" :class="{ 'take-player__wave-bar--done': i / wave.length < pct }" :style="{ blockSize: `${Math.round(h * 40)}px` }" />
        </span>
      </template>
    </div>
    <figcaption class="take-player__bar">
      <button type="button" class="take-player__play" :aria-label="playing ? t('recordings.pause') : t('recordings.play')" :disabled="(!src && !lazy) || loading" @click="toggle">
        <UiGlyph :name="playing ? 'pause' : 'play'" :size="19" />
      </button>
      <template v-if="take.kind === 'video'">
        <span class="take-player__label ui-label">{{ t('recordings.playPause') }}</span>
        <input
          class="take-player__seek"
          type="range"
          min="0"
          :max="duration"
          step="0.1"
          :value="current"
          :disabled="!seekable"
          :aria-label="t('recordings.position')"
          @input="seek"
        >
        <span class="take-player__len" dir="ltr">{{ fmt(duration) }}</span>
      </template>
      <template v-else>
        <span class="take-player__time" dir="ltr">{{ fmt(current) }} / {{ fmt(duration) }}</span>
        <input
          class="take-player__seek"
          type="range"
          min="0"
          :max="duration"
          step="0.1"
          :value="current"
          :disabled="!seekable"
          :aria-label="t('recordings.position')"
          @input="seek"
        >
      </template>
      <button type="button" class="take-player__mini" :aria-label="t('player.mini')" :title="t('player.mini')" :disabled="!src" data-testid="take-mini" @click="emit('mini')">
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
          <path d="M20 11V6a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h5" />
          <rect x="13" y="14" width="9" height="6" rx="1.5" fill="currentColor" stroke="none" />
        </svg>
      </button>
    </figcaption>
  </figure>
</template>
