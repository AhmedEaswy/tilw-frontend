<script setup lang="ts">
/**
 * Voice follow switch and language (specs/007-voice-follow), in the recording setup and the reading settings.
 * Hidden on phones and tablets. On a computer whose browser can't recognise speech it stays listed, but turning it on
 * shows the Chrome / Edge / Safari alert and leaves it off. No Figma frame yet (specs/007-voice-follow/gaps.md).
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
const browserAlert = useVoiceBrowserAlert()
const on = computed({
  get: () => voice.supported && voice.enabled.value,
  set: (v) => {
    if (v && !voice.supported) return browserAlert.show()
    voice.enabled.value = v
  },
})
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
  <div v-if="voice.shown" class="voice-follow-setting">
    <UiToggle v-model="on" :label="t('reader.voice.label')" :description="t('reader.voice.note')" />
    <template v-if="on">
      <UiSelect v-model="lang" size="sm" :options="options" :label="t('reader.voice.lang')" />
      <p v-if="speedNote" class="ui-note voice-follow-setting__note">{{ t('reader.voice.speed') }}</p>
    </template>
  </div>
</template>
