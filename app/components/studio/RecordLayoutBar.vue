<script setup lang="ts">
/**
 * Spec 011: where the camera sits on the shared screen, set on the preview itself rather than in the sources list, so
 * the list stays short and Start stays in view. Shown only with the screen and the camera both on: the layout
 * (bubble, side by side, camera first), then that layout's own choices (shape, side, size, the 3 × 3 position grid).
 * The camera (or the inset screen) can also be dragged on the preview (RecordPreview).
 * Styles: features/app/studio/record-layout.css (`.rec-layout`).
 */
import type { ScreenTake } from '~/composables/useScreenTake'
import { SIZE_MAX, SIZE_MIN, SPOTS, type CamLayout, type ComposeOptions, type Spot } from '~/utils/screenLayout'

const props = defineProps<{ take: ScreenTake }>()
const { t } = useI18n()
const compose = computed(() => props.take.compose.value)

const layouts = computed<{ value: CamLayout; label: string }[]>(() => [
  { value: 'bubble', label: t('studio.share.layoutBubble') },
  { value: 'side', label: t('studio.share.layoutSide') },
  { value: 'pip', label: t('studio.share.layoutPip') },
])
/** The 3 × 3 grid, its middle left empty (nothing sits in the centre of the frame). */
const grid: (Spot | null)[] = [...SPOTS.slice(0, 4), null, ...SPOTS.slice(4)]
const positionLabel = computed(() => (compose.value.layout === 'pip' ? t('studio.share.screenPosition') : t('studio.share.position')))

function set<K extends keyof ComposeOptions>(key: K, value: ComposeOptions[K]) {
  props.take.setCompose({ [key]: value })
}
function onSize(e: Event) {
  set('size', Number((e.target as HTMLInputElement).value) / 100)
}
</script>

<template>
  <div class="rec-layout" role="group" :aria-label="t('studio.share.layout')">
    <span class="rec-layout__seg" role="group" :aria-label="t('studio.share.layout')">
      <button v-for="l in layouts" :key="l.value" type="button" class="rec-layout__opt" :aria-pressed="compose.layout === l.value" @click="set('layout', l.value)">{{ l.label }}</button>
    </span>

    <span v-if="compose.layout === 'bubble'" class="rec-layout__seg" role="group" :aria-label="t('studio.share.bubble')">
      <button type="button" class="rec-layout__opt" :aria-pressed="compose.shape === 'circle'" @click="set('shape', 'circle')">{{ t('studio.share.shapeCircle') }}</button>
      <button type="button" class="rec-layout__opt" :aria-pressed="compose.shape === 'rounded'" @click="set('shape', 'rounded')">{{ t('studio.share.shapeRounded') }}</button>
    </span>

    <span v-if="compose.layout === 'side'" class="rec-layout__seg" role="group" :aria-label="t('studio.share.camSide')">
      <button type="button" class="rec-layout__opt" :aria-pressed="compose.side === 'left'" @click="set('side', 'left')">{{ t('studio.share.left') }}</button>
      <button type="button" class="rec-layout__opt" :aria-pressed="compose.side === 'right'" @click="set('side', 'right')">{{ t('studio.share.right') }}</button>
    </span>
    <template v-else>
      <label class="rec-layout__size">
        <span class="visually-hidden">{{ compose.layout === 'pip' ? t('studio.share.screenSize') : t('studio.share.bubbleSize') }}</span>
        <input class="rec-layout__range" type="range" :min="SIZE_MIN * 100" :max="SIZE_MAX * 100" step="1" :value="Math.round(compose.size * 100)" @input="onSize">
      </label>
      <span class="rec-layout__grid" dir="ltr" role="radiogroup" :aria-label="positionLabel">
        <template v-for="(s, i) in grid" :key="s ?? `mid-${i}`">
          <button
            v-if="s"
            type="button"
            role="radio"
            class="rec-layout__spot"
            :aria-checked="compose.spot === s"
            :aria-label="t(`studio.share.spot.${s}`)"
            :title="t(`studio.share.spot.${s}`)"
            @click="set('spot', s)"
          ><i /></button>
          <span v-else class="rec-layout__spot-mid" aria-hidden="true" />
        </template>
      </span>
    </template>
  </div>
</template>
