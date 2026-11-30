<script setup lang="ts">
/**
 * Recording studio setup column (6:38 / 6:39 / 6:50 / 6:51, phone 6:40 / 6:41, denied 6:78): recording type, devices
 * once the preview is live, voice follow, and the ask (enable, start, retry, permission help).
 * Styles: pages/record.css (`.rec-page__*`).
 */
import type { MediaKind } from '~/composables/useMediaDevices'
import type { DeviceProblem } from '~/composables/useRecordDevices'
import type { GlyphName } from '~/components/ui/UiGlyph.vue'

defineProps<{
  modeOptions: { value: MediaKind; label: string; icon: GlyphName }[]
  requesting: boolean
  live: boolean
  problem: DeviceProblem | null
  supported: boolean
  heading: string
  lede: string
  micId: string
  camId: string
  mics: MediaDeviceInfo[]
  cams: MediaDeviceInfo[]
  showVoice: boolean
  direction: 'rtl' | 'ltr'
  /** Start shows a spinner until the plan is read. */
  planSettled: boolean
  canStart: boolean
  rehearsePath: string
}>()
const kind = defineModel<MediaKind>('kind', { required: true })
defineEmits<{ selectMic: [id: string]; selectCam: [id: string]; enable: []; start: []; closePreview: []; help: [] }>()
const { t } = useI18n()
</script>

<template>
  <section class="rec-page__side" :aria-label="t('studio.setup')">
    <div class="rec-page__type">
      <p class="rec-page__label">{{ t('studio.type') }}</p>
      <div class="rec-page__modes" role="radiogroup" :aria-label="t('studio.type')">
        <button
          v-for="o in modeOptions"
          :key="o.value"
          type="button"
          class="rec-page__mode"
          role="radio"
          :aria-checked="kind === o.value"
          :disabled="requesting"
          @click="kind = o.value"
        >
          <UiGlyph :name="o.icon" :size="19" />{{ o.label }}
        </button>
      </div>
    </div>

    <div v-if="live" class="rec-page__devices">
      <p class="rec-page__label">{{ t('studio.devices') }}</p>
      <DeviceSelect
        :model-value="micId"
        :label="t('studio.mic')"
        icon="mic"
        :devices="mics"
        :fallback="t('studio.defaultMic')"
        @update:model-value="$emit('selectMic', $event)"
      />
      <DeviceSelect
        v-if="kind === 'video'"
        :model-value="camId"
        :label="t('studio.cam')"
        icon="video"
        :devices="cams"
        :fallback="t('studio.defaultCam')"
        @update:model-value="$emit('selectCam', $event)"
      />
    </div>

    <VoiceFollowSetting v-if="showVoice" class="rec-page__voice" :direction="direction" />

    <div class="rec-page__ask">
      <h2 v-if="!live" class="rec-page__ask-title">{{ heading }}</h2>
      <p class="rec-page__lede">{{ lede }}</p>
      <template v-if="live">
        <UiButton block :loading="!planSettled" :disabled="!canStart || !planSettled" @click="$emit('start')">{{ t('studio.start') }}</UiButton>
        <button type="button" class="rec-page__link" @click="$emit('closePreview')">{{ t('studio.closePreview') }}</button>
      </template>
      <template v-else-if="problem === 'denied'">
        <UiButton block @click="$emit('enable')">{{ t('studio.retry') }}</UiButton>
        <UiButton block tone="secondary" :to="rehearsePath">{{ t('studio.continueRehearsal') }}</UiButton>
        <button type="button" class="rec-page__link" @click="$emit('help')">{{ t('studio.permissionHelp') }}</button>
      </template>
      <template v-else>
        <UiButton block :loading="requesting" :disabled="problem === 'unavailable' && !supported" @click="$emit('enable')">
          {{ problem ? t('studio.retry') : kind === 'video' ? t('studio.enableVideo') : t('studio.enableAudio') }}
        </UiButton>
        <button type="button" class="rec-page__link" @click="$emit('help')">{{ t('studio.permissionHelp') }}</button>
      </template>
    </div>
  </section>
</template>
