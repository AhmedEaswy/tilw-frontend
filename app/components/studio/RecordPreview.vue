<script setup lang="ts">
/**
 * Recording studio preview column: the viewfinder (or sound check), the ask (slot: RecordAsk) and the script being
 * recorded. On a computer the column stays in view while the sources scroll, so Start is always on screen.
 * Spec 011: with the screen shared, the viewfinder shows the merged picture exactly as it will be recorded (not
 * mirrored); with the camera on too, the layout bar sits on top of it and the camera (or the inset screen) can be
 * dragged to one of the 8 spots.
 * Styles: pages/record.css, features/app/studio/record-layout.css.
 */
import type { MediaKind } from '~/composables/useMediaDevices'
import type { ScreenTake } from '~/composables/useScreenTake'
import { containIn, spotAt } from '~/utils/screenLayout'

const props = defineProps<{
  kind: MediaKind
  stream: MediaStream | null
  level: number
  history: number[]
  title?: string
  loading: boolean
  composite?: MediaStream | null
  take?: ScreenTake
}>()
const emit = defineEmits<{ chooseText: [] }>()
const { t } = useI18n()

const both = computed(() => !!props.take && props.take.screenOn.value && props.take.cameraOn.value)
/** Side by side has no spot to drag to. */
const draggable = computed(() => both.value && !!props.composite && props.take!.compose.value.layout !== 'side')
const frame = ref<HTMLElement>()
const dragging = ref(false)

/** The spot under the pointer, measured on the picture itself (it is letterboxed inside the viewfinder). */
function spotFor(e: PointerEvent) {
  const video = frame.value?.querySelector('video')
  if (!video) return null
  const r = video.getBoundingClientRect()
  const box = containIn(video.videoWidth, video.videoHeight, { x: r.left, y: r.top, w: r.width, h: r.height, radius: 0 })
  if (!box.w || !box.h) return null
  return spotAt((e.clientX - box.x) / box.w, (e.clientY - box.y) / box.h)
}
function moveTo(e: PointerEvent) {
  const spot = spotFor(e)
  if (spot && spot !== props.take?.compose.value.spot) props.take?.setCompose({ spot })
}
function onDown(e: PointerEvent) {
  if (!draggable.value || e.button !== 0) return
  dragging.value = true
  frame.value?.setPointerCapture(e.pointerId)
  moveTo(e)
}
function onMove(e: PointerEvent) {
  if (dragging.value) moveTo(e)
}
function onUp() {
  dragging.value = false
}
</script>

<template>
  <div class="rec-page__preview">
    <RecordLayoutBar v-if="both && take" class="rec-page__layout" :take="take" />
    <div
      ref="frame"
      class="rec-page__frame"
      :class="{ 'is-draggable': draggable, 'is-dragging': dragging }"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
    >
      <Viewfinder
        class="rec-page__vf"
        :kind="props.composite ? 'video' : kind"
        :stream="props.composite ?? stream"
        :mirror="!props.composite"
        :level="level"
        :history="history"
      />
      <p v-if="draggable" class="rec-page__drag-hint">{{ t('studio.share.dragHint') }}</p>
    </div>
    <slot />
    <div class="rec-page__script">
      <span class="rec-page__script-name"><UiGlyph name="file" :size="20" /><UiSkeleton v-if="loading" h="18px" w="180px" r="4px" inline /><span v-else dir="auto">{{ title }}</span></span>
      <button type="button" class="rec-page__link rec-page__link--sm" data-testid="choose-text" @click="emit('chooseText')">{{ t('studio.chooseText') }}</button>
    </div>
  </div>
</template>
