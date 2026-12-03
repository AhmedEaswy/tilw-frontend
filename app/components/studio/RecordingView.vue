<script setup lang="ts">
/**
 * Capture screen (6:44 camera, 6:56 audio; phone 6:45, 6:57): toolbar with the script title and the
 * recording indicator + timer, the monitor glass with the camera (video takes) beside the prompter, and the
 * transport with the level meter, "إيقاف وحفظ" and the 10-minute note.
 */
import type { ReadingSettings } from '~/services/types'
import type { Timeline } from '~/utils/reader'

const props = defineProps<{
  title: string
  kind: 'audio' | 'video'
  stream: MediaStream | null
  elapsedMs: number
  /** Release 2: the plan's take length (Infinity = no cap). */
  limitMs?: number
  level: number
  saving: boolean
  paragraphs: string[]
  units?: Phrase[][]
  holdAt?: number | null
  saidWord?: number | null
  timeline: Timeline
  progress: number
  paragraph: number
  direction: 'rtl' | 'ltr'
  settings: ReadingSettings
  smooth: boolean
}>()
const emit = defineEmits<{ stop: [] }>()
const { t, locale } = useI18n()
const limit = computed(() => props.limitMs ?? RECORD_LIMIT_MS)
const limitMinutes = computed(() => Math.round(limit.value / 60_000))

const video = ref<HTMLVideoElement>()
watch([video, () => props.stream], ([el, s]) => {
  if (el && el.srcObject !== s) {
    el.srcObject = s
    if (s) void el.play().catch(() => {})
  }
}, { immediate: true })

const remaining = computed(() => limit.value - props.elapsedMs)
const nearLimit = computed(() => Number.isFinite(limit.value) && remaining.value <= 60_000)

const stopBtn = ref<HTMLButtonElement>()
onMounted(() => stopBtn.value?.focus())
</script>

<template>
  <section class="rec-view" :class="`rec-view--${kind}`">
    <header class="rec-view__bar">
      <h1 class="rec-view__name" dir="auto">{{ title }}</h1>
      <p class="rec-view__indicator" role="status">
        <i class="rec-view__tally" aria-hidden="true" />
        <span>{{ t('studio.recordingNow') }}</span>
        <span class="rec-view__time" dir="ltr">{{ formatDuration(elapsedMs) }}</span>
      </p>
    </header>

    <div class="rec-view__body">
      <div class="rec-view__glass ui-glass ui-glass--framed">
        <div v-if="kind === 'video'" class="rec-view__cam-box">
          <video ref="video" class="rec-view__cam" autoplay muted playsinline />
          <span class="rec-view__edge" aria-hidden="true" />
        </div>
        <ReaderSurface
          class="rec-view__prompter"
          bare
          :paragraphs="paragraphs"
          :units="units"
          :hold-at="holdAt"
          :said-word="saidWord"
          :timeline="timeline"
          :progress="progress"
          :paragraph="paragraph"
          :direction="direction"
          :settings="settings"
          :smooth="smooth"
        />
      </div>
    </div>

    <footer class="rec-view__transport">
      <div class="rec-view__level">
        <span class="rec-view__level-label"><LogoMotion motion="voice" surface="stage" :width="26" :level="level" />{{ t('studio.level') }}</span>
        <span class="rec-view__meter"><UiGlyph name="mic" :size="19" /><LevelMeter size="md" :level="level" /></span>
      </div>
      <div class="rec-view__actions ui-actions ui-actions--nowrap ui-actions--center ui-actions--between ui-actions--gap-16">
        <p class="rec-view__cap" :class="{ 'rec-view__cap--warn': nearLimit }" aria-live="polite">
          {{ nearLimit ? t('studio.remaining', { time: formatDuration(Math.max(0, remaining)) }) : (Number.isFinite(limit) ? t('studio.maxMinutes', { n: limitMinutes, unit: unitFor(limitMinutes, 'minute', locale) }) : '') }}
        </p>
        <button ref="stopBtn" type="button" class="rec-view__stop" :disabled="saving" @click="emit('stop')">
          <UiGlyph name="stop" :size="20" />
          <span>{{ saving ? t('studio.saving') : t('studio.stopSave') }}</span>
        </button>
      </div>
    </footer>
  </section>
</template>
