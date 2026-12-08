<script setup lang="ts">
/**
 * Recording studio: the ask under the preview (enable, start, retry, permission help) with a line saying what the take
 * will record. It sits right under the viewfinder on a computer and stays pinned to the bottom of the screen on a
 * phone, so Start is in view however many source options are open above it.
 * Styles: pages/record.css (`.rec-page__ask*`).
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
  /** Start shows a spinner until the plan is read. */
  planSettled: boolean
  canStart: boolean
  rehearsePath: string
}>()
defineEmits<{ enable: []; start: []; closePreview: []; help: [] }>()
const { t } = useI18n()
/** The camera or the microphone is on, so the browser must be asked for them before recording. */
const needDevices = computed(() => props.take.cameraOn.value || props.take.micOn.value)
/** Something will be recorded: the asked devices are live, and there is a picture or a sound. */
const recordable = computed(() => (needDevices.value ? props.live : true) && (props.take.screenOn.value || (props.live && needDevices.value)))
const lede = computed(() => (props.take.screenOn.value ? t('studio.share.lede') : props.lede))
/** What the take will hold, in the order of the sources list. */
const summary = computed(() => {
  const on = [
    props.take.screenOn.value && t('studio.share.screen'),
    props.take.cameraOn.value && t('studio.share.camera'),
    props.take.micOn.value && t('studio.share.mic'),
    props.take.screenAudioOn.value && t('studio.share.screenAudio'),
  ].filter((x): x is string => !!x)
  return on.join(' · ')
})
</script>

<template>
  <div class="rec-page__ask">
    <div class="rec-page__ask-copy">
      <h2 v-if="!live && !take.screenOn.value" class="rec-page__ask-title">{{ heading }}</h2>
      <p class="rec-page__lede">{{ lede }}</p>
    </div>
    <div class="rec-page__ask-actions">
      <template v-if="recordable">
        <!-- <p class="rec-page__ask-summary"><span>{{ t('studio.share.willRecord') }}</span> {{ summary }}</p> -->
        <UiButton block :loading="!planSettled" :disabled="!canStart || !planSettled" @click="$emit('start')">{{ t('studio.start') }}</UiButton>
        <button v-if="live" type="button" class="rec-page__link rec-page__link--sm" @click="$emit('closePreview')">{{ t('studio.closePreview') }}</button>
      </template>
      <p v-else-if="!needDevices" class="rec-page__ask-summary text-stage-cue">{{ t('studio.share.needSource') }}</p>
      <template v-else-if="problem === 'denied'">
        <UiButton block @click="$emit('enable')">{{ t('studio.retry') }}</UiButton>
        <UiButton block tone="secondary" :to="rehearsePath">{{ t('studio.continueRehearsal') }}</UiButton>
        <button type="button" class="rec-page__link rec-page__link--sm" @click="$emit('help')">{{ t('studio.permissionHelp') }}</button>
      </template>
      <template v-else>
        <UiButton block :loading="requesting" :disabled="problem === 'unavailable' && !supported" @click="$emit('enable')">
          {{ problem ? t('studio.retry') : take.cameraOn.value ? t('studio.enableVideo') : t('studio.enableAudio') }}
        </UiButton>
        <button type="button" class="rec-page__link rec-page__link--sm" @click="$emit('help')">{{ t('studio.permissionHelp') }}</button>
      </template>
    </div>
  </div>
</template>
