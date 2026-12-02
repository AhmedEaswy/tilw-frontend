<script setup lang="ts">
/**
 * Desktop (6:74) layout option 4: a script's older takes as chips in one row under its card, so every script keeps the
 * same height whatever its number of takes. The row scrolls sideways: drag it with the mouse (touch and trackpads
 * scroll it natively) or drag the thumb on the custom track below, which shows where you are and how much is left.
 * Where each take is (Drive status) and its "…" menu live on the take's own page; a take that can't be reached keeps
 * a warning mark here.
 */
import type { TakeMeta } from '~/services/takes'
import { takePlace } from '~/utils/storage'
import { takePath } from '~/composables/useTakePage'

const props = defineProps<{
  takes: TakeMeta[]
  /** The take on screen (take review): marked, kept in view, and its chip doesn't navigate. */
  current?: string
  /** Switch takes without adding history entries (take review). */
  replace?: boolean
  /** Where a chip leads; a take's own page by default. */
  link?: (id: string) => string
}>()
const { t, num, kindLabel } = useTakeLine()
const uploads = useUploadsStore()

const strip = ref<HTMLElement>()
const track = ref<HTMLElement>()
/** Share of the row that is visible (thumb size) and how far it has scrolled (0 … 1). */
const view = ref(1)
const progress = ref(0)
const overflows = computed(() => view.value < 0.999)

function measure() {
  const el = strip.value
  if (!el) return
  const max = el.scrollWidth - el.clientWidth
  view.value = el.scrollWidth ? el.clientWidth / el.scrollWidth : 1
  // RTL scrolls with negative scrollLeft in current browsers; the distance from the start is what counts.
  progress.value = max > 0 ? Math.min(1, Math.abs(el.scrollLeft) / max) : 0
}
// Re-measure when the row resizes and when a chip does: chips widen after the page font loads, or when a title
// changes, without the row itself changing size.
let ro: ResizeObserver | null = null
function observe() {
  ro?.disconnect()
  const el = strip.value
  if (!el || typeof ResizeObserver === 'undefined') return
  ro = new ResizeObserver(measure)
  ro.observe(el)
  for (const chip of el.children) ro.observe(chip)
}
/** Bring the current take's chip into view (take review), without moving the page. */
function showCurrent() {
  const el = strip.value
  const chip = el?.querySelector('.is-current') as HTMLElement | null
  if (!el || !chip) return
  const a = el.getBoundingClientRect()
  const b = chip.getBoundingClientRect()
  if (b.left < a.left) el.scrollLeft -= a.left - b.left + 16
  else if (b.right > a.right) el.scrollLeft += b.right - a.right + 16
}
watch(() => props.current, () => nextTick(showCurrent))

onMounted(() => {
  observe()
  measure()
  showCurrent()
  void document.fonts?.ready.then(measure)
})
// New or removed takes: watch the new chips too.
watch(() => props.takes.map(x => x.id).join(), () => nextTick(() => {
  observe()
  measure()
}))
onBeforeUnmount(() => ro?.disconnect())

const bad = (take: TakeMeta) => {
  const p = takePlace(take, uploads.entries[take.id]).place
  return p === 'failed' || p === 'unreachable'
}

/** Keep receiving the pointer outside the element; harmless if the browser refuses. */
function capture(el: HTMLElement, id: number) {
  try { el.setPointerCapture(id) } catch { /* pointer already gone */ }
}

// ---------- drag the row with the mouse ----------
// A press only turns into a drag past this many pixels, so a click with a little hand wobble still opens the chip.
const DRAG_START = 10
let drag: { x: number; left: number; moved: boolean } | null = null
const dragging = ref(false)
let swallowClick = false
function onDown(e: PointerEvent) {
  // A new press starts clean: a drag that ended outside the row must not eat this click.
  swallowClick = false
  if (e.pointerType !== 'mouse' || e.button !== 0 || !overflows.value) return
  drag = { x: e.clientX, left: strip.value!.scrollLeft, moved: false }
}
function onMove(e: PointerEvent) {
  if (!drag) return
  const dx = e.clientX - drag.x
  if (!drag.moved && Math.abs(dx) < DRAG_START) return
  if (!drag.moved) capture(strip.value!, e.pointerId)
  drag.moved = true
  dragging.value = true
  strip.value!.scrollLeft = drag.left - dx
}
function onUp() {
  swallowClick = !!drag?.moved
  drag = null
  dragging.value = false
}
/** A drag that ends on a chip must not open it. */
function onClickCapture(e: MouseEvent) {
  if (swallowClick) {
    e.preventDefault()
    e.stopPropagation()
    swallowClick = false
  }
}

/** Scroll the row to `left` over ~250 ms (our own animation, so it behaves the same in every browser). */
let anim = 0
const reduced = usePreferredReducedMotion()
function glide(left: number) {
  const el = strip.value!
  cancelAnimationFrame(anim)
  const from = el.scrollLeft
  if (reduced.value === 'reduce') return void (el.scrollLeft = left)
  const start = performance.now()
  const step = (now: number) => {
    const k = Math.min(1, (now - start) / 250)
    el.scrollLeft = from + (left - from) * (1 - (1 - k) ** 3)
    if (k < 1) anim = requestAnimationFrame(step)
  }
  anim = requestAnimationFrame(step)
}
onBeforeUnmount(() => cancelAnimationFrame(anim))

// ---------- the custom track: drag the thumb, or press the track to jump ----------
let thumbDrag: { x: number; left: number } | null = null
function ratio() {
  const el = strip.value!
  return el.scrollWidth / track.value!.clientWidth
}
function onThumbDown(e: PointerEvent) {
  if (e.button !== 0) return
  e.stopPropagation()
  thumbDrag = { x: e.clientX, left: strip.value!.scrollLeft }
  capture(e.currentTarget as HTMLElement, e.pointerId)
}
function onThumbMove(e: PointerEvent) {
  if (!thumbDrag) return
  // Physical pixels map the same way in both directions: moving the thumb right scrolls right.
  strip.value!.scrollLeft = thumbDrag.left + (e.clientX - thumbDrag.x) * ratio()
}
function onThumbUp() {
  thumbDrag = null
}
function onTrackDown(e: PointerEvent) {
  if (e.button !== 0) return
  const el = strip.value!
  const box = track.value!.getBoundingClientRect()
  const rtl = getComputedStyle(el).direction === 'rtl'
  // Where along the track, measured from its start edge, with the thumb centred there.
  const along = rtl ? box.right - e.clientX : e.clientX - box.left
  const target = Math.max(0, Math.min(1, along / box.width - view.value / 2) / (1 - view.value || 1))
  const max = el.scrollWidth - el.clientWidth
  glide((rtl ? -1 : 1) * target * max)
}
/** Arrow keys on the track move one chip's width. */
function onTrackKey(e: KeyboardEvent) {
  const el = strip.value!
  const step = (el.querySelector('.take-chips__chip') as HTMLElement | null)?.offsetWidth ?? 120
  const rtl = getComputedStyle(el).direction === 'rtl'
  const dir = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (e.key === 'Home' || e.key === 'End') {
    e.preventDefault()
    const max = el.scrollWidth - el.clientWidth
    glide(e.key === 'Home' ? 0 : (rtl ? -max : max))
    return
  }
  if (!dir) return
  e.preventDefault()
  const max = el.scrollWidth - el.clientWidth
  const lo = rtl ? -max : 0
  const hi = rtl ? 0 : max
  glide(Math.max(lo, Math.min(hi, el.scrollLeft + dir * step)))
}
</script>

<template>
  <div class="take-chips">
    <div
      ref="strip"
      class="take-chips__strip"
      :class="{ 'is-dragging': dragging,'can-back': overflows && progress > 0.005, 'can-more': overflows && progress < 0.995 }"
      @scroll.passive="measure"
      @pointerdown="onDown"
      @pointermove="onMove"
      @pointerup="onUp"
      @pointercancel="onUp"
      @click.capture="onClickCapture"
      @dragstart.prevent
    >
      <NuxtLink
        v-for="take in takes"
        :key="take.id"
        :to="(link ?? takePath)(take.id)"
        :replace="replace"
        :aria-current="take.id === current ? 'page' : undefined"
        class="take-chips__chip"
        :class="{ 'is-bad': bad(take), 'is-current': take.id === current }"
      >
        <b><span class="take-chips__title" dir="auto" :title="take.driveOnly ? take.scriptTitle : undefined">{{ take.driveOnly ? take.scriptTitle : t('recordings.take', { n: num(take.number) }) }}</span><span v-if="take.starred" class="take-chips__star" :title="t('recordings.best')"><UiGlyph name="star" :size="14" :label="t('recordings.best')" /></span></b>
        <small>{{ kindLabel(take.kind) }}  ·  {{ formatDuration(take.durationMs) }}</small>
        <span v-if="bad(take)" class="take-chips__warn" :title="t('uploads.place.unreachable')" aria-hidden="true">!</span>
      </NuxtLink>
    </div>

    <div v-if="overflows" class="take-chips__bar">
      <div
        ref="track"
        class="take-chips__track"
        role="scrollbar"
        tabindex="0"
        :aria-label="t('recordings.takes')"
        aria-orientation="horizontal"
        :aria-valuenow="Math.round(progress * 100)"
        aria-valuemin="0"
        aria-valuemax="100"
        @pointerdown="onTrackDown"
        @keydown="onTrackKey"
      >
        <span
          class="take-chips__thumb"
          :style="{ inlineSize: `${view * 100}%`, insetInlineStart: `${progress * (1 - view) * 100}%` }"
          @pointerdown="onThumbDown"
          @pointermove="onThumbMove"
          @pointerup="onThumbUp"
          @pointercancel="onThumbUp"
        />
      </div>
      <span class="take-chips__count">{{ t('recordings.moreTakes', { n: num(takes.length) }) }}</span>
    </div>
  </div>
</template>
