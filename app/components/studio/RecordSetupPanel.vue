<script setup lang="ts">
/**
 * Recording studio setup column (6:38 / 6:39 / 6:50 / 6:51, phone 6:40 / 6:41, denied 6:78): the sources as layers
 * (spec 011: screen, camera, microphone, screen audio, each with its device), voice follow, and the ask (enable, start,
 * retry, permission help).
 * Styles: pages/record.css (`.rec-page__*`).
 */
import type { DeviceProblem } from '~/composables/useRecordDevices'
import type { ScreenTake } from '~/composables/useScreenTake'

const props = defineProps<{
  take: ScreenTake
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
defineEmits<{ selectMic: [id: string]; selectCam: [id: string]; enable: []; start: []; closePreview: []; help: [] }>()
const { t } = useI18n()
/** The camera or the microphone is on, so the browser must be asked for them before recording. */
const needDevices = computed(() => props.take.cameraOn.value || props.take.micOn.value)
/** Something will be recorded: the asked devices are live, and there is a picture or a sound. */
const recordable = computed(() => (needDevices.value ? props.live : true) && (props.take.screenOn.value || (props.live && needDevices.value)))
const lede = computed(() => (props.take.screenOn.value ? t('studio.share.lede') : props.lede))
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

    <div class="rec-page__ask">
      <h2 v-if="!live && !take.screenOn.value" class="rec-page__ask-title">{{ heading }}</h2>
      <p class="rec-page__lede">{{ lede }}</p>
      <template v-if="recordable">
        <UiButton block :loading="!planSettled" :disabled="!canStart || !planSettled" @click="$emit('start')">{{ t('studio.start') }}</UiButton>
        <button v-if="live" type="button" class="rec-page__link" @click="$emit('closePreview')">{{ t('studio.closePreview') }}</button>
      </template>
      <p v-else-if="!needDevices" class="rec-page__lede">{{ t('studio.share.needSource') }}</p>
      <template v-else-if="problem === 'denied'">
        <UiButton block @click="$emit('enable')">{{ t('studio.retry') }}</UiButton>
        <UiButton block tone="secondary" :to="rehearsePath">{{ t('studio.continueRehearsal') }}</UiButton>
        <button type="button" class="rec-page__link" @click="$emit('help')">{{ t('studio.permissionHelp') }}</button>
      </template>
      <template v-else>
        <UiButton block :loading="requesting" :disabled="problem === 'unavailable' && !supported" @click="$emit('enable')">
          {{ problem ? t('studio.retry') : take.cameraOn.value ? t('studio.enableVideo') : t('studio.enableAudio') }}
        </UiButton>
        <button type="button" class="rec-page__link" @click="$emit('help')">{{ t('studio.permissionHelp') }}</button>
      </template>
    </div>
  </section>
</template>
