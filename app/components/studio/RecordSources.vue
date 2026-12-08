<script setup lang="ts">
/**
 * Spec 011 "Layer stack": the record page's sources as layers (Screen, Camera, Microphone, Screen audio), each with
 * its own switch and, once on, its own device. Each layer stays one line plus its device, so Start is not pushed out
 * of view; where the camera sits on the shared screen is set on the preview (RecordLayoutBar).
 * Styles: features/app/studio/record-sources.css (`.rec-src`).
 */
import type { ScreenTake } from '~/composables/useScreenTake'

const props = defineProps<{
  take: ScreenTake
  live: boolean
  requesting: boolean
  micId: string
  camId: string
  mics: MediaDeviceInfo[]
  cams: MediaDeviceInfo[]
}>()
defineEmits<{ selectMic: [id: string]; selectCam: [id: string] }>()
const { t } = useI18n()

const share = computed(() => props.take.share)

const surfaceName = computed(() => {
  const s = share.value.surface.value
  return t(s === 'monitor' ? 'studio.share.surfaceMonitor' : s === 'window' ? 'studio.share.surfaceWindow' : s === 'browser' ? 'studio.share.surfaceBrowser' : 'studio.share.surfaceUnknown')
})
const cameraSub = computed(() => {
  if (!props.take.cameraOn.value) return t('studio.share.off')
  if (!props.take.screenOn.value) return t('studio.share.cameraFull')
  const l = props.take.compose.value.layout
  return t(l === 'side' ? 'studio.share.cameraSide' : l === 'pip' ? 'studio.share.cameraPip' : 'studio.share.cameraBubble')
})
const audioSub = computed(() => {
  if (!props.take.screenOn.value) return t('studio.share.screenAudioNeedsScreen')
  if (!share.value.canCarryAudio.value) return t('studio.share.screenAudioWindow')
  if (!share.value.hasAudio.value) return t('studio.share.screenAudioNone')
  return t('studio.share.screenAudioOn')
})
</script>

<template>
  <div class="rec-src">
    <p class="rec-page__label">{{ t('studio.share.sources') }}</p>
    <div class="rec-src__layers">
      <!-- Screen -->
      <section v-if="share.supported.value" class="rec-src__layer" :class="{ 'is-on': take.screenOn.value }">
        <div class="rec-src__head">
          <span class="rec-src__icon"><StudioIcon name="screen" /></span>
          <span class="rec-src__name">{{ t('studio.share.screen') }}<small>{{ take.screenOn.value ? t('studio.share.sharingWhat', { what: surfaceName }) : t('studio.share.screenOff') }}</small></span>
          <button v-if="take.screenOn.value" type="button" class="rec-page__link rec-page__link--sm" @click="take.changeScreen()">{{ t('studio.share.change') }}</button>
          <UiSwitch :model-value="take.screenOn.value" :label="t('studio.share.screen')" @update:model-value="take.toggleScreen()" />
        </div>
      </section>

      <!-- Camera -->
      <section class="rec-src__layer" :class="{ 'is-on': take.cameraOn.value }">
        <div class="rec-src__head">
          <span class="rec-src__icon"><StudioIcon name="camera" /></span>
          <span class="rec-src__name">{{ t('studio.share.camera') }}<small>{{ cameraSub }}</small></span>
          <UiSwitch :model-value="take.cameraOn.value" :label="t('studio.share.camera')" :disabled="requesting" @update:model-value="take.toggleCamera()" />
        </div>
        <DeviceSelect
          v-if="take.cameraOn.value && live"
          class="rec-src__device"
          :model-value="camId"
          :label="t('studio.cam')"
          icon="video"
          :devices="cams"
          :fallback="t('studio.defaultCam')"
          @update:model-value="$emit('selectCam', $event)"
        />
      </section>

      <!-- Microphone -->
      <section class="rec-src__layer" :class="{ 'is-on': take.micOn.value }">
        <div class="rec-src__head">
          <span class="rec-src__icon"><StudioIcon name="mic" /></span>
          <span class="rec-src__name">{{ t('studio.share.mic') }}<small>{{ take.micOn.value ? t('studio.share.micOn') : t('studio.share.off') }}</small></span>
          <UiSwitch :model-value="take.micOn.value" :label="t('studio.share.mic')" @update:model-value="take.setMic($event)" />
        </div>
        <DeviceSelect
          v-if="take.micOn.value && live"
          class="rec-src__device"
          :model-value="micId"
          :label="t('studio.mic')"
          icon="mic"
          :devices="mics"
          :fallback="t('studio.defaultMic')"
          @update:model-value="$emit('selectMic', $event)"
        />
      </section>

      <!-- Screen audio -->
      <section v-if="share.supported.value" class="rec-src__layer" :class="{ 'is-on': take.screenAudioOn.value }">
        <div class="rec-src__head">
          <span class="rec-src__icon"><StudioIcon name="speaker" /></span>
          <span class="rec-src__name">{{ t('studio.share.screenAudio') }}<small>{{ audioSub }}</small></span>
          <UiSwitch
            :model-value="take.screenAudioOn.value"
            :label="t('studio.share.screenAudio')"
            :disabled="!take.screenAudioAvailable.value"
            @update:model-value="take.setScreenAudio($event)"
          />
        </div>
      </section>
    </div>
  </div>
</template>
