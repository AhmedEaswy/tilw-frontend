<script setup lang="ts">
/**
 * Feature 004 (research R10, Figma L5 `278:273`, offline `278:331`, recording `286:424`): the phone's controls, shared by /remote and,
 * later, the studio when the Tilw app reads. Presentational: the studio's state in, commands out.
 * Large Play/Pause, Previous and Next for one-handed use; speed, text size, back to the start and record below.
 * Targets are at least 44×44; the result of the last command is announced politely.
 */
import type { CommandType, StudioState } from '~/services/types'
import type { CommandResult } from '~/services/link/remote'
import { FONT_STEPS } from '~/utils/reader'

const props = defineProps<{
  state: StudioState | null
  lastResult: CommandResult | null
  /** Studio offline or not connected: controls can't be used. */
  disabled: boolean
  previews: boolean
}>()
const emit = defineEmits<{ send: [type: CommandType, extra?: { paragraph?: number; wpm?: number }] }>()
const { t } = useI18n()
const nf = new Intl.NumberFormat('en')

const playing = computed(() => !!props.state?.playing)
/** Manual mode has no auto-scroll: the studio refuses play and speed, so they're off and the phone says why. */
const manual = computed(() => props.state?.mode === 'manual')
const recording = computed(() => props.state?.recording.state ?? 'unavailable')
const isRecording = computed(() => recording.value === 'recording' || recording.value === 'countdown')
const sizeIdx = computed(() => (props.state ? FONT_STEPS.indexOf(props.state.fontSize) : -1))

const now = shallowRef(new Date())
useIntervalFn(() => (now.value = new Date()), 1000)
const elapsed = computed(() => {
  const at = props.state?.recording.startedAt
  if (recording.value !== 'recording' || !at) return null
  const s = Math.max(0, Math.floor((now.value.getTime() - new Date(at).getTime()) / 1000))
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
})

/** The take's state under the title. It comes from what the studio reports, never guessed on the phone (spec 004 US3). */
const recLine = computed(() => {
  switch (recording.value) {
    case 'countdown': return t('remote.rec.countdown')
    case 'recording': return elapsed.value ? t('remote.rec.recordingFor', { time: elapsed.value }) : t('remote.rec.recording')
    case 'saving': return t('remote.rec.saving')
    case 'saved': return t('remote.rec.saved')
    case 'failed': return t('remote.rec.failed')
    default: return ''
  }
})

const resultText = computed(() => {
  const r = props.lastResult
  if (!r) return ''
  const command = t(`remote.commands.${r.type}`)
  switch (r.outcome) {
    case 'sending': return t('remote.result.sending', { command })
    case 'applied': return t('remote.result.applied', { command })
    case 'refused': return t(`remote.refused.${r.reason ?? 'unsupported'}`)
    default: return t('remote.result.notDelivered')
  }
})

const send = (type: CommandType, extra?: { paragraph?: number; wpm?: number }) => !props.disabled && emit('send', type, extra)
</script>

<template>
  <section class="remote-controls" :class="{ 'remote-controls--off': disabled }" :aria-label="t('remote.pageTitle')">
    <div class="remote-controls__head">
      <h1 class="remote-controls__title" dir="auto">{{ state?.scriptTitle ?? t('remote.waitingState') }}</h1>
      <p v-if="state" class="remote-controls__meta">
        {{ t('remote.paragraphOf', { n: nf.format(state.paragraph + 1), total: nf.format(state.paragraphCount) }) }}
        · {{ t('remote.wpm', { n: nf.format(state.wpm) }) }}
        · {{ state.playing ? t('remote.playing') : t('remote.paused') }}
      </p>
      <p v-if="recLine" class="remote-controls__recline" :class="`remote-controls__recline--${recording}`" role="status">
        <span class="remote-controls__recdot" aria-hidden="true" /><span dir="auto">{{ recLine }}</span>
      </p>
    </div>

    <div class="remote-controls__controls" :aria-disabled="disabled">
      <!-- The landing page's remote card (rk-*): previous | play | next in reading order (Next on the left in Arabic). -->
      <div class="remote-controls__tiles">
        <button type="button" class="remote-controls__tile" :aria-label="t('remote.commands.previous')" :disabled="disabled" @click="send('previous')">
          <UiGlyph name="prev" :size="24" />
          <span>{{ t('remote.short.previous') }}</span>
        </button>
        <button
          type="button"
          class="remote-controls__tile remote-controls__tile--play"
          :aria-label="playing ? t('remote.commands.pause') : t('remote.commands.play')"
          :disabled="disabled || manual"
          @click="send(playing ? 'pause' : 'play')"
        >
          <UiGlyph :name="playing ? 'pause' : 'play'" :size="28" />
          <span>{{ playing ? t('remote.short.pause') : t('remote.commands.play') }}</span>
        </button>
        <button type="button" class="remote-controls__tile" :aria-label="t('remote.commands.next')" :disabled="disabled" @click="send('next')">
          <UiGlyph name="next" :size="24" />
          <span>{{ t('remote.short.next') }}</span>
        </button>
      </div>
    </div>

    <div v-if="state?.preview" class="remote-controls__preview">
      <p class="remote-controls__cur" dir="auto">{{ state.preview.current }}</p>
      <p v-if="state.preview.next" class="remote-controls__nxt" dir="auto">{{ state.preview.next }}</p>
    </div>
    <p v-else-if="state && !previews" class="remote-controls__nopreview">{{ t('remote.noPreview') }}</p>

    <div class="remote-controls__controls" :aria-disabled="disabled">
      <div class="remote-controls__steppers">
        <div class="remote-controls__stepper" role="group" :aria-label="t('remote.speed')">
          <span class="remote-controls__stepper-label">{{ t('remote.speed') }}</span>
          <button type="button" :aria-label="t('remote.commands.slower')" :disabled="disabled || manual" @click="send('slower')">−</button>
          <b dir="ltr">{{ state ? nf.format(state.wpm) : '—' }}</b>
          <button type="button" :aria-label="t('remote.commands.faster')" :disabled="disabled || manual" @click="send('faster')">+</button>
        </div>
        <div class="remote-controls__stepper" role="group" :aria-label="t('remote.textSize')">
          <span class="remote-controls__stepper-label">{{ t('remote.textSize') }}</span>
          <button type="button" :aria-label="t('remote.commands.textSmaller')" :disabled="disabled || sizeIdx <= 0" @click="send('textSmaller')">−</button>
          <b dir="ltr">{{ state?.fontSize ?? '—' }}</b>
          <button type="button" :aria-label="t('remote.commands.textBigger')" :disabled="disabled || sizeIdx >= FONT_STEPS.length - 1" @click="send('textBigger')">+</button>
        </div>
      </div>

      <div class="remote-controls__extra">
        <button
          v-if="recording !== 'unavailable'"
          type="button"
          class="remote-controls__pill remote-controls__pill--rec"
          :class="{ 'is-on': isRecording }"
          :disabled="disabled"
          @click="send(isRecording ? 'recordStop' : 'recordStart')"
        >
          <span class="remote-controls__recdot" aria-hidden="true" />
          {{ isRecording ? t('remote.commands.recordStop') : t('remote.commands.recordStart') }}
          <span v-if="elapsed" dir="ltr" class="remote-controls__time">{{ elapsed }}</span>
        </button>
        <button v-else type="button" class="remote-controls__pill" :disabled="disabled" @click="send('recordStart')">
          <span class="remote-controls__recdot" aria-hidden="true" />{{ t('remote.commands.recordStart') }}
        </button>
        <button type="button" class="remote-controls__pill" :disabled="disabled" @click="send('restart')">
          <UiGlyph name="rewind" :size="18" />{{ t('remote.commands.restart') }}
        </button>
      </div>
    </div>

    <p class="remote-controls__result" :class="lastResult ? `remote-controls__result--${lastResult.outcome}` : undefined" aria-live="polite">
      <UiGlyph v-if="lastResult?.outcome === 'applied'" name="check" :size="18" />
      <span>{{ resultText }}</span>
    </p>

    <p v-if="manual" class="remote-controls__nopreview" role="status">{{ t('remote.manualMode') }}</p>
  </section>
</template>
