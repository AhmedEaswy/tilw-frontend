<script setup lang="ts">
/**
 * Recording studio setup column (6:38 / 6:39 / 6:50 / 6:51, phone 6:40 / 6:41, denied 6:78): the sources as layers
 * (spec 011: screen, camera, microphone, screen audio, each with its device) and voice follow. The ask (enable, start,
 * retry, permission help) lives under the preview (RecordAsk), so it stays in view however long this column grows.
 * Styles: pages/record.css (`.rec-page__*`).
 */
import type { ScreenTake } from '~/composables/useScreenTake'

defineProps<{
  take: ScreenTake
  requesting: boolean
  live: boolean
  micId: string
  camId: string
  mics: MediaDeviceInfo[]
  cams: MediaDeviceInfo[]
  showVoice: boolean
  direction: 'rtl' | 'ltr'
}>()
defineEmits<{ selectMic: [id: string]; selectCam: [id: string] }>()
const { t } = useI18n()
</script>

<template>
  <section class="rec-page__side" :aria-label="t('studio.setup')">
    <RecordSources
      :take="take"
      :live="live"
      :requesting="requesting"
      :mic-id="micId"
      :cam-id="camId"
      :mics="mics"
      :cams="cams"
      @select-mic="$emit('selectMic', $event)"
      @select-cam="$emit('selectCam', $event)"
    />

    <VoiceFollowSetting v-if="showVoice" class="rec-page__voice" :direction="direction" />
  </section>
</template>
