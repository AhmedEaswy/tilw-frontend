<script setup lang="ts">
/**
 * Feature 005 (A3 confirm/working `295:356`, A4 cost `295:428`, A5 cost/working `295:482`): the part every speech
 * flow shares. Shows the length, cost and balance, the language, that own keys don't apply to speech and that audio
 * goes straight to the provider, before anything is spent (US3 #2, US4 #8). Then runs the transcription with its
 * steps and hands the result over. Failures say what happens to the credits without promising a refund (spec
 * clarification 5).
 */
import type { SpeechLanguage, SpeechPurpose, TranscriptionEstimate } from '~/services/types'
import { declaredSeconds, clockLabel } from '~/services/ai/audio'
import { canPay } from '~/services/ai/errors'
import { runTranscription, type TranscribeRun, type TranscribeStep } from '~/services/ai/transcribe'
import { qk } from '~/services/query/keys'

const props = defineProps<{
  blob: Blob
  seconds: number
  purpose: SpeechPurpose
  /** Extra rows shown first (file name, take). */
  rows?: { label: string; value: string }[]
  goKey?: string
  cancelLabel?: string
  /** Steps shown before the run's own (captions: preparing the take's audio). */
  extraSteps?: { key: string; label: string }[]
  /** After the run (captions: building the files). */
  afterStep?: string
}>()
const emit = defineEmits<{ done: [run: TranscribeRun]; cancel: []; busy: [boolean] }>()
const ownKeys = useOwnKeys()
const { t } = useI18n()
const ai = useAiStore()
const plan = usePlanStore()
const upgrade = useUpgrade()
const services = useServices()
const { credits, errorCopy, copyFor } = useAiText()
const { show } = useToast()

const LANG_KEY = 'tilw:ai:language'
const language = ref<SpeechLanguage>((import.meta.client && (localStorage.getItem(LANG_KEY) as SpeechLanguage | null)) || 'auto')
watch(language, (l) => {
  try {
    localStorage.setItem(LANG_KEY, l)
  } catch { /* not important */ }
})

const seconds = computed(() => declaredSeconds(props.seconds))
// The cost for this recording, fetched again each time the panel opens (the balance may have changed).
const estimateInput = computed(() => ({ seconds: seconds.value, bytes: props.blob.size, mimeType: props.blob.type || 'audio/webm', purpose: props.purpose }))
const estimateRes = useResource({
  key: () => qk.ai.transcriptionEstimate(estimateInput.value),
  load: async () => {
    const e = await services.ai.transcriptionEstimate(estimateInput.value)
    ai.setBalance(e.balance)
    return e
  },
  staleTime: 0,
  keepPrevious: false,
})
const estimate = computed<TranscriptionEstimate | null>(() => estimateRes.data.value ?? null)
const running = ref(false)
const step = ref<TranscribeStep>('permission')
/** A failed run (the estimate's own failure is read from the resource). */
const runError = ref<{ title: string; text: string } | null>(null)
const estimateFailed = computed(() => !!estimateRes.error.value && !estimateRes.loading.value)
const error = computed(() => runError.value ?? (estimateFailed.value ? errorCopy(estimateRes.error.value) : null))
const phase = computed<'cost' | 'working' | 'error'>(() => (running.value ? 'working' : error.value ? 'error' : 'cost'))
const live = ref('')

const short = computed(() => {
  const e = estimate.value
  if (!e || canPay(e.balance, e.credits)) return null
  return copyFor(e.balance < 0 ? 'negative' : 'credits', { balance: e.balance, cost: e.credits })
})

async function go() {
  if (!estimate.value) return
  running.value = true
  emit('busy', true)
  live.value = t('ai.speech.working')
  try {
    const run = await runTranscription({
      ai: services.ai,
      speech: services.speech,
      blob: props.blob,
      seconds: seconds.value,
      language: language.value,
      purpose: props.purpose,
      onStep: (s) => {
        step.value = s
        if (s !== 'done') live.value = t(`ai.speech.steps.${s}`)
      },
    })
    ai.refreshCredits()
    const nothing = props.purpose === 'captions' ? !run.result.words.length : !run.result.transcript.trim()
    if (run.transcription?.state === 'failed' && nothing) {
      fail(copyFor('provider_failed'))
      return
    }
    if (nothing) {
      fail(copyFor('nothing_heard'))
      return
    }
    // Paid text is never thrown away: when settling didn't go through, the service settles it later.
    if (!run.transcription) show(t('ai.speech.settleLater'), 'info', 6000)
    emit('done', run)
  } catch (e) {
    ai.refreshCredits()
    fail(errorCopy(e))
  } finally {
    emit('busy', false)
  }
}
// After a good run the steps stay up while the parent takes the result; a failure swaps them for the message.
function fail(copy: { title: string; text: string }) {
  running.value = false
  runError.value = copy
  live.value = copy.title
}

const steps = computed(() => [
  ...(props.extraSteps ?? []).map(s => ({ ...s, state: 'done' as const })),
  ...(['permission', 'sending', 'settling'] as const).map((k, i, all) => {
    const at = all.indexOf(step.value as typeof all[number])
    const cur = step.value === 'done' ? all.length : at
    return { key: k, label: t(`ai.speech.steps.${k}`), state: i < cur ? 'done' as const : i === cur ? 'now' as const : 'todo' as const }
  }),
  ...(props.afterStep ? [{ key: 'after', label: props.afterStep, state: step.value === 'done' ? 'now' as const : 'todo' as const }] : []),
])
const langOptions = computed(() => (['auto', 'ar', 'en'] as const).map(v => ({ value: v, label: t(`ai.common.lang.${v}`) })))
</script>

<template>
  <div class="transcribe-panel" data-testid="transcribe-panel">
    <p class="visually-hidden" aria-live="polite">{{ live }}</p>

    <template v-if="phase === 'cost'">
      <dl class="transcribe-panel__rows">
        <div v-for="r in rows ?? []" :key="r.label" class="transcribe-panel__row"><dt class="transcribe-panel__term">{{ r.label }}</dt><dd class="transcribe-panel__value" dir="auto">{{ r.value }}</dd></div>
        <div class="transcribe-panel__row"><dt class="transcribe-panel__term">{{ t('ai.speech.length') }}</dt><dd class="transcribe-panel__value" dir="ltr">{{ clockLabel(seconds) }}</dd></div>
        <div class="transcribe-panel__row"><dt class="transcribe-panel__term">{{ t('ai.speech.cost') }}</dt><dd class="transcribe-panel__value" data-testid="transcribe-cost">{{ estimate ? credits(estimate.credits) : '…' }}</dd></div>
        <div class="transcribe-panel__row"><dt class="transcribe-panel__term">{{ t('ai.speech.balance') }}</dt><dd class="transcribe-panel__value" dir="ltr" data-testid="transcribe-balance">{{ estimate?.balance ?? '…' }}</dd></div>
      </dl>
      <UiSegmented v-model="language" :label="t('ai.common.language')" :options="langOptions" />
      <p v-if="ownKeys" class="ui-note ui-note--sm ui-note--tight">{{ t('ai.common.ownKeyNoSpeech') }}</p>
      <p class="ui-note ui-note--sm ui-note--tight">{{ t('ai.common.privacy') }}</p>
      <AiMessage v-if="short" :title="short.title" :text="short.text" data-testid="transcribe-short">
        <template #actions>
          <UiButton v-if="!plan.isPro && upgrade.available.value" size="sm" @click="upgrade.open()">{{ t('ai.common.upgrade') }}</UiButton>
        </template>
      </AiMessage>
      <div class="ui-actions ui-actions--stack ui-actions--gap-10">
        <UiButton :disabled="!estimate || !!short" data-testid="transcribe-go" @click="go">{{ t(goKey ?? 'ai.speech.go', { cost: credits(estimate?.credits ?? 1) }) }}</UiButton>
        <UiButton tone="secondary" @click="emit('cancel')">{{ cancelLabel ?? t('ai.common.cancel') }}</UiButton>
      </div>
    </template>

    <template v-else-if="phase === 'working'">
      <LogoMotion class="transcribe-panel__mark" motion="load" :width="56" />
      <ol class="transcribe-panel__steps" aria-busy="true">
        <li v-for="s in steps" :key="s.key" class="transcribe-panel__step" :class="`transcribe-panel__step--${s.state}`">
          <UiGlyph v-if="s.state === 'done'" name="check" :size="18" />
          <i v-else class="transcribe-panel__dot" aria-hidden="true" />
          <span>{{ s.label }}</span>
        </li>
      </ol>
      <p class="ui-note ui-note--sm ui-note--tight">{{ t('ai.common.privacy') }}</p>
    </template>

    <template v-else-if="error">
      <AiMessage :title="error.title" :text="error.text" tone="error" data-testid="transcribe-error">
        <template #actions>
          <UiButton tone="secondary" @click="emit('cancel')">{{ t('ai.common.close') }}</UiButton>
        </template>
      </AiMessage>
    </template>
  </div>
</template>
