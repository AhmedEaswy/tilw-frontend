<script setup lang="ts">
/**
 * Voice follow switch and language (specs/007-voice-follow), in the recording setup and the reading settings.
 * Renders nothing where voice follow can't run. No Figma frame yet (specs/007-voice-follow/gaps.md).
 */
import { DICTATION_LANGS } from '~/services/ai/recognition'
import type { VoiceLang } from '~/composables/useVoiceFollow'

const props = defineProps<{
  direction: 'rtl' | 'ltr'
  /** Say that the reading speed is what happens when listening stops. */
  speedNote?: boolean
}>()

const { t } = useI18n()
const voice = useVoicePreference()
// "Auto" listens for the script's own language and says which; every language can also be chosen by hand.
const options = computed(() => [
  { value: 'auto' as VoiceLang, label: t('reader.voice.auto', { lang: t(`ai.dictate.langs.${voice.autoLang(props.direction)}`) }) },
  ...DICTATION_LANGS.map(v => ({ value: v as VoiceLang, label: t(`ai.dictate.langs.${v}`) })),
])
const lang = computed<VoiceLang | null>({
  get: () => voice.choice.value,
  set: v => v && voice.setLang(v),
})
</script>

<template>
  <div v-if="voice.supported" class="voice-follow-setting">
    <UiToggle v-model="voice.enabled.value" :label="t('reader.voice.label')" :description="t('reader.voice.note')" />
    <template v-if="voice.enabled.value">
      <UiSelect v-model="lang" size="sm" :options="options" :label="t('reader.voice.lang')" />
      <p v-if="speedNote" class="ui-note voice-follow-setting__note">{{ t('reader.voice.speed') }}</p>
    </template>
  </div>
</template>
