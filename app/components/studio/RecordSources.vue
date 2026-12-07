<script setup lang="ts">
/**
 * Spec 011 "Layer stack": the record page's sources as layers (Screen, Camera, Microphone, Screen audio), each with
 * its own switch and, once on, its own device. With the screen and the camera both on, the camera's place on the
 * screen: a bubble in one of 8 spots, side by side, or camera first with the screen inset.
 * Styles: features/app/studio/record-sources.css (`.rec-src`).
 */
import type { ScreenTake } from '~/composables/useScreenTake'
import { SIZE_MAX, SIZE_MIN, SPOTS, type CamLayout, type ComposeOptions, type Spot } from '~/utils/screenLayout'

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
const compose = computed(() => props.take.compose.value)
const both = computed(() => props.take.screenOn.value && props.take.cameraOn.value)

const surfaceName = computed(() => {
  const s = share.value.surface.value
  return t(s === 'monitor' ? 'studio.share.surfaceMonitor' : s === 'window' ? 'studio.share.surfaceWindow' : s === 'browser' ? 'studio.share.surfaceBrowser' : 'studio.share.surfaceUnknown')
})
const cameraSub = computed(() => {
  if (!props.take.cameraOn.value) return t('studio.share.off')
  if (!props.take.screenOn.value) return t('studio.share.cameraFull')
  const l = compose.value.layout
  return t(l === 'side' ? 'studio.share.cameraSide' : l === 'pip' ? 'studio.share.cameraPip' : 'studio.share.cameraBubble')
})
const audioSub = computed(() => {
  if (!props.take.screenOn.value) return t('studio.share.screenAudioNeedsScreen')
  if (!share.value.canCarryAudio.value) return t('studio.share.screenAudioWindow')
  if (!share.value.hasAudio.value) return t('studio.share.screenAudioNone')
  return t('studio.share.screenAudioOn')
})

const layouts = computed<{ value: CamLayout; label: string }[]>(() => [
  { value: 'bubble', label: t('studio.share.layoutBubble') },
  { value: 'side', label: t('studio.share.layoutSide') },
  { value: 'pip', label: t('studio.share.layoutPip') },
])
/** The 3 × 3 grid, its middle left empty (nothing sits in the centre of the frame). */
const grid: (Spot | null)[] = [...SPOTS.slice(0, 4), null, ...SPOTS.slice(4)]

function set<K extends keyof ComposeOptions>(key: K, value: ComposeOptions[K]) {
  props.take.setCompose({ [key]: value })
}
function onSize(e: Event) {
  set('size', Number((e.target as HTMLInputElement).value) / 100)
}
</script>

<template>
  <div class="rec-src">
    <p class="rec-page__label">{{ t('studio.share.sources') }}</p>
    <div class="rec-src__layers">
      <!-- Screen -->
      <section v-if="share.supported.value" class="rec-src__layer" :class="{ 'is-on': take.screenOn.value }">
        <div class="rec-src__head">
          <span class="rec-src__icon"><StudioIcon name="screen" /></span>
          <span class="rec-src__name">{{ t('studio.share.screen') }}<small>{{ take.screenOn.value ? t('studio.share.screenOn') : t('studio.share.screenOff') }}</small></span>
          <UiSwitch :model-value="take.screenOn.value" :label="t('studio.share.screen')" @update:model-value="take.toggleScreen()" />
        </div>
        <div v-if="take.screenOn.value" class="rec-src__row">
          <span class="rec-src__row-label">{{ t('studio.share.sharing') }}</span>
          <span class="rec-src__row-value" dir="auto">{{ surfaceName }}</span>
          <button type="button" class="rec-page__link rec-page__link--sm" @click="take.changeScreen()">{{ t('studio.share.change') }}</button>
        </div>
      </section>

      <!-- Camera -->
      <section class="rec-src__layer" :class="{ 'is-on': take.cameraOn.value }">
        <div class="rec-src__head">
          <span class="rec-src__icon"><StudioIcon name="camera" /></span>
          <span class="rec-src__name">{{ t('studio.share.camera') }}<small>{{ cameraSub }}</small></span>
          <UiSwitch :model-value="take.cameraOn.value" :label="t('studio.share.camera')" :disabled="requesting" @update:model-value="take.toggleCamera()" />
        </div>
        <template v-if="take.cameraOn.value">
          <DeviceSelect
            v-if="live"
            class="rec-src__device"
            :model-value="camId"
            :label="t('studio.cam')"
            icon="video"
            :devices="cams"
            :fallback="t('studio.defaultCam')"
            @update:model-value="$emit('selectCam', $event)"
          />
          <template v-if="both">
            <div class="rec-src__opts">
              <span class="rec-src__opts-label">{{ t('studio.share.layout') }}</span>
              <button v-for="l in layouts" :key="l.value" type="button" class="rec-src__opt" :aria-pressed="compose.layout === l.value" @click="set('layout', l.value)">{{ l.label }}</button>
            </div>
            <div v-if="compose.layout === 'bubble'" class="rec-src__opts">
              <span class="rec-src__opts-label">{{ t('studio.share.bubble') }}</span>
              <button type="button" class="rec-src__opt" :aria-pressed="compose.shape === 'circle'" @click="set('shape', 'circle')">{{ t('studio.share.shapeCircle') }}</button>
              <button type="button" class="rec-src__opt" :aria-pressed="compose.shape === 'rounded'" @click="set('shape', 'rounded')">{{ t('studio.share.shapeRounded') }}</button>
            </div>
            <div v-if="compose.layout === 'side'" class="rec-src__opts">
              <span class="rec-src__opts-label">{{ t('studio.share.camSide') }}</span>
              <button type="button" class="rec-src__opt" :aria-pressed="compose.side === 'left'" @click="set('side', 'left')">{{ t('studio.share.left') }}</button>
              <button type="button" class="rec-src__opt" :aria-pressed="compose.side === 'right'" @click="set('side', 'right')">{{ t('studio.share.right') }}</button>
            </div>
            <template v-else>
              <label class="rec-src__opts">
                <span class="rec-src__opts-label">{{ compose.layout === 'pip' ? t('studio.share.screenSize') : t('studio.share.bubbleSize') }}</span>
                <input class="rec-src__range" type="range" :min="SIZE_MIN * 100" :max="SIZE_MAX * 100" step="1" :value="Math.round(compose.size * 100)" @input="onSize">
              </label>
              <div class="rec-src__opts">
                <span class="rec-src__opts-label">{{ compose.layout === 'pip' ? t('studio.share.screenPosition') : t('studio.share.position') }}</span>
                <span class="rec-src__grid" dir="ltr" role="radiogroup" :aria-label="compose.layout === 'pip' ? t('studio.share.screenPosition') : t('studio.share.position')">
                  <template v-for="(s, i) in grid" :key="s ?? `mid-${i}`">
                    <button
                      v-if="s"
                      type="button"
                      role="radio"
                      class="rec-src__spot"
                      :aria-checked="compose.spot === s"
                      :aria-label="t(`studio.share.spot.${s}`)"
                      :title="t(`studio.share.spot.${s}`)"
                      @click="set('spot', s)"
                    ><i /></button>
                    <span v-else class="rec-src__spot-mid" aria-hidden="true" />
                  </template>
                </span>
              </div>
            </template>
          </template>
        </template>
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
