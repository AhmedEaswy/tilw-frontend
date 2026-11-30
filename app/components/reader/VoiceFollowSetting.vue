<script setup lang="ts">
/**
 * Voice follow switch and language (specs/007-voice-follow), in the recording setup and the reading settings.
 * Renders nothing where voice follow can't run. No Figma frame yet (specs/007-voice-follow/gaps.md).
 */
import type { DictationLang } from '~/services/ai/recognition'

const props = defineProps<{
  direction: 'rtl' | 'ltr'
  /** Say that the reading speed is what happens when listening stops. */
  speedNote?: boolean
}>()

const { t } = useI18n()
const voice = useVoicePreference()
const options = computed(() => voice.langsFor(props.direction).map(v => ({ value: v, label: t(`ai.dictate.langs.${v}`) })))
const lang = computed<DictationLang | null>({
  // `stored` is read so the choice updates here when it changes elsewhere.
  get: () => (voice.stored.value, voice.langFor(props.direction)),
  set: v => v && voice.setLang(v),
})
</script>

<template>
  <div v-if="voice.supported" class="vf-set">
    <UiToggle v-model="voice.enabled.value" :label="t('reader.voice.label')" :description="t('reader.voice.note')" />
    <template v-if="voice.enabled.value">
      <UiSelect v-if="options.length > 1" v-model="lang" size="sm" :options="options" :label="t('reader.voice.lang')" />
      <p v-if="speedNote" class="note">{{ t('reader.voice.speed') }}</p>
    </template>
  </div>
</template>

<style scoped>
.vf-set {
  display: grid;
  gap: 10px;
}
.note {
  margin: 0;
  color: var(--tilw-text-muted);
  font: 400 14px/22px var(--tilw-font-ar);
}
</style>
