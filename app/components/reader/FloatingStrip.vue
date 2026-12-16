<script setup lang="ts">
/**
 * Feature 008, design B "Cue strip": the floating window as a wide, short strip under the camera. The line to say now
 * (big) and the next line (dim), a cue mark, a progress line, and the controls at the end: play, the share chip
 * and the reading settings. The controls fade while reading after two seconds without the pointer, and come back on
 * hover or focus. Text size follows the window's height. Drives nothing itself, like FloatingMonitor.
 */
import type { ReaderEngine } from '~/composables/useReaderEngine'
import type { ReadingSettings } from '~/services/types'

const props = defineProps<{
  engine: ReaderEngine
  width: number
  height: number
  settingsOpen: boolean
  /** Spec 011: the "Visible when sharing" note, shared with the record bar. */
  shareOpen: boolean
  /** Spec 011: the record bar is attached and carries the controls; the strip shows only the lines. */
  bare?: boolean
  /** Word position voice follow heard last, or null. */
  saidWord?: number | null
}>()
const emit = defineEmits<{ update: [patch: Partial<ReadingSettings>]; settings: []; share: [open: boolean] }>()
const { t } = useI18n()
const reader = useReaderStore()
const settings = computed(() => reader.settings)

const phrases = computed(() => reader.units.flat())
const index = computed(() => Math.min(props.engine.phrase.value, Math.max(0, phrases.value.length - 1)))
const now = computed(() => phrases.value[index.value]?.text ?? '')
const next = computed(() => phrases.value[index.value + 1]?.text ?? '')
/** The line to say now, cut at the word voice follow heard last (when it is in this line). */
const nowPieces = computed(() => {
  const start = phrases.value.slice(0, index.value).reduce((n, p) => n + p.words, 0)
  const k = (props.saidWord ?? -1) - start
  const words = phrases.value[index.value]?.words ?? 0
  return markedPieces(now.value, [], k >= 0 && k < words ? wordRange(now.value, k) : null)
})
const pct = computed(() => {
  const total = props.engine.timeline.value.total
  return total ? Math.min(100, (props.engine.progress.value / total) * 100) : 0
})

/** The saved size is a step on top of the strip's own scale, as in the monitor. */
const SIZE_STEP: Record<ReadingSettings['fontSize'], number> = { S: 0.9, M: 1, L: 1.15, XL: 1.3 }
const nowPx = computed(() => Math.round(Math.min(48, Math.max(20, props.height * 0.21)) * SIZE_STEP[settings.value.fontSize]))
const nextPx = computed(() => Math.round(nowPx.value * 0.66))

const manual = computed(() => settings.value.mode === 'manual')
const active = computed(() => props.engine.playing.value || props.engine.countdown.value > 0)

// ----- controls fade while reading -----
const idle = ref(false)
let timer: ReturnType<typeof setTimeout> | undefined
function wake() {
  idle.value = false
  clearTimeout(timer)
  timer = setTimeout(() => (idle.value = true), 2000)
}
const quiet = computed(() => idle.value && active.value && !props.settingsOpen && !shareOpen.value)
onMounted(wake)
onBeforeUnmount(() => clearTimeout(timer))

const shareOpen = computed(() => props.shareOpen)
</script>

<template>
  <div class="floating-strip" :class="{ 'is-quiet': quiet }" @pointermove="wake" @focusin="wake">
    <span class="floating-strip__cue" aria-hidden="true" />

    <div class="floating-strip__lines" :dir="reader.direction" :class="{ 'is-mirrored': settings.mirror }" aria-live="off">
      <template v-if="engine.countdown.value">
        <p class="floating-strip__now floating-strip__count" role="status">{{ engine.countdown.value }}</p>
      </template>
      <template v-else-if="engine.ended.value">
        <p class="floating-strip__now" role="status">{{ t('reader.end.title') }}</p>
      </template>
      <Transition v-else name="floating-strip-line" mode="out-in">
        <div :key="index" class="floating-strip__pair">
          <p class="floating-strip__now" :style="{ fontSize: `${nowPx}px` }"><template v-for="(piece, k) in nowPieces" :key="k"><span v-if="piece.said" class="floating-strip__said">{{ piece.text }}</span><template v-else>{{ piece.text }}</template></template></p>
          <p v-if="next" class="floating-strip__next" :style="{ fontSize: `${nextPx}px` }">{{ next }}</p>
        </div>
      </Transition>
    </div>

    <div v-if="!bare" class="floating-strip__controls" role="toolbar" :aria-label="t('reader.transport')">
      <button
        v-if="engine.ended.value"
        type="button"
        class="floating-transport__play"
        :aria-label="t('reader.end.restart')"
        @click="engine.restart()"
      >
        <UiGlyph name="rewind" :size="18" />
      </button>
      <button
        v-else
        type="button"
        class="floating-transport__play"
        :aria-label="manual ? t('reader.next') : active ? t('reader.pause') : t('reader.play')"
        :aria-pressed="manual ? undefined : active"
        @click="manual ? engine.next() : engine.toggle()"
      >
        <UiGlyph :name="manual ? 'next' : active ? 'pause' : 'play'" :size="18" />
      </button>
      <button
        type="button"
        class="floating-transport__btn floating-strip__share"
        :class="{ 'is-on': shareOpen }"
        :aria-label="t('reader.float.share.visible')"
        :aria-expanded="shareOpen"
        aria-controls="floating-strip-note"
        @click="emit('share', !shareOpen)"
      >
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></svg>
      </button>
      <button
        type="button"
        class="floating-transport__btn floating-transport__gear"
        data-float-gear
        :class="{ 'is-on': settingsOpen }"
        :aria-label="t('reader.openSettings')"
        :aria-expanded="settingsOpen"
        @click="emit('settings')"
      >
        <UiGlyph name="settings" :size="18" />
      </button>
    </div>

    <p v-if="shareOpen" id="floating-strip-note" class="floating-monitor__note floating-strip__note" role="note">
      {{ t('reader.float.share.tip') }}
      <button type="button" class="floating-monitor__note-close" :aria-label="t('reader.recovery.close')" @click="emit('share', false)">
        <UiGlyph name="close" :size="14" />
      </button>
    </p>

    <div class="floating-strip__progress" aria-hidden="true"><i :style="{ inlineSize: `${pct}%` }" /></div>
  </div>
</template>
