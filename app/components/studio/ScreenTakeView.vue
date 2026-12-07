<script setup lang="ts">
/**
 * Spec 011: the studio tab during a screen take. The merged picture fills the tab, nothing boxed around it; the time
 * and the sources float on top, and the record bar floats over it (or sits in the floating prompter when attached).
 * The script is read in the floating prompter, so it never shows in what is shared, and the record bar lives in the
 * prompter's window (always on top). The tab shows the bar only if that window couldn't open or was closed.
 * Styles: features/app/studio/screen-take.css (`.screen-take`).
 */
import type { FloatingSession } from '~/composables/useFloatingSession'
import type { ScreenTake } from '~/composables/useScreenTake'

const props = defineProps<{
  title: string
  stream: MediaStream | null
  elapsedMs: number
  limitMs?: number
  paused: boolean
  saving: boolean
  take: ScreenTake
  /** The floating prompter, when it is open for this take. */
  session: FloatingSession | null
}>()
const emit = defineEmits<{ stop: []; pause: [] }>()
const { t, locale } = useI18n()

const video = ref<HTMLVideoElement>()
watch([video, () => props.stream], ([el, s]) => {
  if (el && el.srcObject !== s) {
    el.srcObject = s
    if (s) void el.play().catch(() => {})
  }
}, { immediate: true })

const limit = computed(() => props.limitMs ?? RECORD_LIMIT_MS)
const remaining = computed(() => limit.value - props.elapsedMs)
const nearLimit = computed(() => Number.isFinite(limit.value) && remaining.value <= 60_000)
const limitMinutes = computed(() => Math.round(limit.value / 60_000))

const floatOpen = computed(() => !!props.session?.active.value)
/** The bar lives in the floating prompter's window; in the tab only when that window couldn't open or was closed. */
const docked = computed(() => floatOpen.value && !!props.session?.recording.value && !!props.session?.dockEl.value)
const opacity = computed(() => props.session?.opacity.value ?? FLOAT_OPACITY_DEFAULT)

const engine = computed(() => props.session?.engine ?? null)
const manual = computed(() => props.session?.studio.settings.value.mode === 'manual')
function play() {
  const e = engine.value
  if (!e) return
  if (manual.value) e.next()
  else e.toggle()
}

const sources = computed(() => {
  const k = props.take
  return [
    k.showScreen.value && { key: 'screen', icon: 'screen' as const, label: t('studio.share.screen') },
    k.showCamera.value && { key: 'camera', icon: 'camera' as const, label: t('studio.share.camera') },
    k.micOn.value && { key: 'mic', icon: 'mic' as const, label: t('studio.share.mic') },
    k.screenAudioOn.value && { key: 'audio', icon: 'speaker' as const, label: t('studio.share.screenAudio') },
  ].filter(Boolean) as { key: string; icon: 'screen' | 'camera' | 'mic' | 'speaker'; label: string }[]
})

const barProps = computed(() => ({
  elapsedMs: props.elapsedMs,
  paused: props.paused,
  saving: props.saving,
  screenShown: props.take.showScreen.value,
  cameraShown: props.take.showCamera.value,
  cameraAvailable: props.take.cameraOn.value,
  micOn: props.take.micOn.value,
  screenAudioOn: props.take.screenAudioOn.value,
  screenAudioAvailable: props.take.screenAudioAvailable.value,
  opacity: opacity.value,
}))
const barEvents = {
  toggleScreen: () => props.take.toggleShown('screen'),
  toggleCamera: () => props.take.toggleShown('camera'),
  toggleMic: () => props.take.setMic(!props.take.micOn.value),
  toggleScreenAudio: () => props.take.setScreenAudio(!props.take.screenAudioWanted.value),
  pause: () => emit('pause'),
  stop: () => emit('stop'),
}
</script>

<template>
  <section class="screen-take">
    <video ref="video" class="screen-take__picture" autoplay muted playsinline />

    <header class="screen-take__top">
      <p class="screen-take__status" :class="{ 'is-paused': paused }" role="status">
        <i class="screen-take__tally" aria-hidden="true" />
        <span>{{ paused ? t('studio.bar.paused') : t('studio.recordingNow') }}</span>
        <b dir="ltr">{{ formatDuration(elapsedMs) }}</b>
      </p>
      <h1 class="screen-take__title" dir="auto">{{ title }}</h1>
      <ul class="screen-take__chips">
        <li v-for="s in sources" :key="s.key"><StudioIcon :name="s.icon" :size="13" />{{ s.label }}</li>
      </ul>
    </header>

    <p v-if="nearLimit" class="screen-take__limit" aria-live="polite">
      {{ t('studio.remaining', { time: formatDuration(Math.max(0, remaining)) }) }}
    </p>
    <p v-else-if="Number.isFinite(limit)" class="visually-hidden">{{ t('studio.maxMinutes', { n: limitMinutes, unit: unitFor(limitMinutes, 'minute', locale) }) }}</p>

    <p v-if="!floatOpen" class="screen-take__nofloat" role="note">{{ t('studio.share.noFloat') }}</p>
    <p v-else class="screen-take__moved">{{ t('studio.bar.inPrompter') }}</p>

    <RecordBar v-if="!docked" placement="tab" v-bind="barProps" v-on="barEvents" />
    <Teleport v-if="docked && session?.dockEl.value" :to="session.dockEl.value">
      <RecordBar
        placement="dock"
        v-bind="barProps"
        :playing="engine?.playing.value"
        :manual="manual"
        :share-open="session.shareOpen.value"
        :menu-open="session.menuOpen.value"
        v-on="barEvents"
        @rewind="engine?.restart()"
        @prev="engine?.prev()"
        @play="play"
        @next="engine?.next()"
        @share="session.setShareOpen(!session.shareOpen.value)"
        @settings="session.toggleMenu()"
      />
    </Teleport>
  </section>
</template>
