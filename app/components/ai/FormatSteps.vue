<script setup lang="ts">
/**
 * A running format, step by step as the server streams it (backend FormatController::streamed). The logo plays the
 * current step's animation; passed steps are ticked. `retrying` shows only when a part had to be asked again.
 * Styles: features/app/ai/format-steps.css.
 */
import type { FormatProgress, FormatStep } from '~/services/types'
import type { LogoMotionName } from '~/utils/logoMotion'

const props = defineProps<{ steps: FormatProgress[] }>()
const { t } = useI18n()

/** Each step has its own logo animation, repeated until the next step starts. */
const MOTION: Record<FormatStep, { motion: LogoMotionName; every: number; erase?: boolean }> = {
  reading: { motion: 'glass', every: 0.5 },
  writing: { motion: 'pen', every: 0.3, erase: true },
  retrying: { motion: 'talk', every: 0 },
  checking: { motion: 'blink', every: 0.4 },
  fixing: { motion: 'talk', every: 0 },
  waiting: { motion: 'blink', every: 0.6 },
  saving: { motion: 'drop', every: 0.4 },
}

const current = computed<FormatProgress>(() => props.steps.at(-1) ?? { step: 'reading' })
const rows = computed(() => {
  const has = (step: FormatStep) => props.steps.some(s => s.step === step)
  // The server checks after writing, then fixes what broke a rule (older servers retry before checking).
  const order: FormatStep[] = ['reading', 'writing', ...(has('waiting') ? ['waiting' as const] : []), ...(has('retrying') ? ['retrying' as const] : []), 'checking', ...(has('fixing') ? ['fixing' as const] : []), 'saving']
  const at = order.indexOf(current.value.step)
  return order.map((step, i) => ({ step, state: i < at ? 'done' : i === at ? 'now' : 'todo' }))
})
function label(step: FormatStep) {
  const last = props.steps.findLast(s => s.step === step)
  const parts = last?.parts ?? 0
  if (step === 'writing' && parts > 1) return t('ai.format.steps.writingParts', { n: parts })
  if (step === 'fixing' && last?.try && last.of) return t('ai.format.steps.fixingTry', { n: last.try, of: last.of })
  if (step === 'waiting' && last?.try && last.of) return t(last.switched ? 'ai.format.steps.switching' : 'ai.format.steps.waitingTry', { n: last.try, of: last.of })
  return t(`ai.format.steps.${step}`)
}

// Seconds since the run started, so a long step still shows it is alive.
const started = Date.now()
const seconds = ref(0)
let timer: ReturnType<typeof setInterval> | undefined
onMounted(() => (timer = setInterval(() => (seconds.value = Math.floor((Date.now() - started) / 1000)), 1000)))
onBeforeUnmount(() => clearInterval(timer))
</script>

<template>
  <div class="format-steps" aria-busy="true" data-testid="format-steps">
    <LogoMotion
      :key="current.step"
      class="format-steps__mark"
      :motion="MOTION[current.step].motion"
      :every="MOTION[current.step].every"
      :erase="MOTION[current.step].erase"
      :width="64"
    />
    <b class="format-steps__now" aria-live="polite">{{ label(current.step) }}</b>
    <ol class="format-steps__list">
      <li v-for="r in rows" :key="r.step" class="format-steps__step" :class="`format-steps__step--${r.state}`" :data-step="r.step">
        <UiGlyph v-if="r.state === 'done'" name="check" :size="16" />
        <i v-else class="format-steps__dot" aria-hidden="true" />
        <span>{{ label(r.step) }}</span>
        <small v-if="r.state === 'now' && seconds >= 2" class="format-steps__time">{{ t('ai.format.steps.seconds', { n: seconds }) }}</small>
      </li>
    </ol>
  </div>
</template>
