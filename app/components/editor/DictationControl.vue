<script setup lang="ts">
/**
 * The small square microphone in the editor's footer. It replaced the Dictate dialogs so dictating never leaves the
 * editor (spec 005 gaps G-A7). Pressing it starts dictation, with
 * the Record setup page's soundbar beside it showing the voice while listening; pressing again stops. The words wait gray in the
 * editor until Enter (or the check button, for phones) adds them; Esc (or the cross) throws them away.
 */
import type { DictationLang } from '~/services/ai/recognition'

defineProps<{
  /** Dictation can run here (the plan's speech to text, or the browser's own recognition). */
  supported: boolean
  readOnly?: boolean
  listening: boolean
  finishing: boolean
  /** Microphone level, 0..1, for the soundbar. */
  level: number
  /** Words are waiting to be confirmed. */
  hasText: boolean
  /** The provider writes the text, for credits. */
  cloud: boolean
  langOptions: { value: DictationLang; label: string }[]
}>()
const lang = defineModel<DictationLang>('lang', { required: true })
const emit = defineEmits<{ toggle: []; confirm: []; discard: [] }>()
const { t } = useI18n()
const browserAlert = useVoiceBrowserAlert()
</script>

<template>
  <div class="dictation-control" data-testid="dictation">
    <UiTooltip v-if="!supported" v-slot="{ describedby }" :text="t('ai.dictate.unsupported')">
      <button type="button" class="dictation-control__sq dictation-control__sq--off" aria-disabled="true" :aria-label="t('ai.tools.dictate')" :aria-describedby="describedby" data-testid="dictate-mic" @click="browserAlert.show()">
        <UiGlyph name="mic" :size="16" />
      </button>
    </UiTooltip>
    <template v-else>
      <button
        type="button"
        class="dictation-control__sq dictation-control__sq--mic"
        :disabled="readOnly || finishing"
        :aria-pressed="listening"
        :aria-label="listening ? t('ai.speech.stop') : t('ai.tools.dictate')"
        :title="listening ? t('ai.speech.stop') : t(cloud ? 'ai.tools.dictateRecordHint' : 'ai.dictate.privacy')"
        data-dictation-enter
        data-testid="dictate-mic"
        @click="emit('toggle')"
      >
        <UiGlyph :name="listening ? 'stop' : 'mic'" :size="16" />
      </button>
      <span v-if="listening" class="dictation-control__bar" data-testid="dictate-level"><LogoMotion motion="voice" surface="stage" :width="17" :level="level" /><LevelMeter :level="level" /></span>
      <template v-if="listening || finishing || hasText">
        <button type="button" class="dictation-control__sq" :disabled="!hasText || finishing" :aria-label="t('ai.dictate.insert')" :title="t('ai.dictate.insert')" data-testid="dictate-insert" @click="emit('confirm')">
          <UiGlyph name="check" :size="16" />
        </button>
        <button type="button" class="dictation-control__sq" :aria-label="t('ai.dictate.discard')" :title="t('ai.dictate.discard')" data-testid="dictate-discard" @click="emit('discard')">
          <UiGlyph name="close" :size="16" />
        </button>
        <UiSelect v-model="lang" class="dictation-control__lang" :options="langOptions" :disabled="cloud && listening" size="sm" :label="t('ai.dictate.lang')" data-testid="dictate-lang" />
      </template>
    </template>
    <p class="dictation-control__status" role="status" data-testid="dictate-status">
      <template v-if="finishing">{{ t('ai.speech.working') }}</template>
      <template v-else-if="listening">{{ t(cloud ? 'ai.dictate.listeningCloud' : 'ai.dictate.listeningHint') }}</template>
      <template v-else-if="hasText">{{ t('ai.dictate.pendingHint') }}</template>
    </p>
  </div>
</template>
