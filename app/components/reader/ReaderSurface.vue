<script setup lang="ts">
/**
 * Reading monitor from "Rehearsal" (6:26 desktop, 6:31 phone): housing with the paragraph position row and
 * an inset glass. The script is shown as phrase blocks (one per stop, see utils/phrases.ts) that move under
 * a fixed reading point with `transform` only: the block being read is lit, the rest are dimmed and fade at
 * the glass edges. A gap between blocks is a stop; a pause mark from the editor shows as a chip and the
 * reader holds on it (see useReaderEngine).
 *
 * The cue band of the Figma frames is back, but it is sized to the block being read (with a little padding
 * that always fits inside the gap between blocks), so it never reaches the text above or below. Every block
 * keeps one size so nothing reflows while reading.
 */
import type { ReadingSettings } from '~/services/types'
import type { ReaderLayout, Timeline } from '~/utils/reader'

const props = defineProps<{
  paragraphs: string[]
  /** Phrase blocks per paragraph; derived from `paragraphs` (without pauses) when not given. */
  units?: Phrase[][]
  /** Word position voice follow heard last, or null. */
  saidWord?: number | null
  /** Word position of the pause being held, or null. */
  holdAt?: number | null
  timeline: Timeline
  progress: number
  paragraph: number
  direction: 'rtl' | 'ltr'
  settings: ReadingSettings
  /** Step between paragraphs with a short ease (manual mode, not when reduced motion is on). */
  smooth: boolean
  /** Prompter inside the recording monitor (6:44): no housing or glass of its own, label only. */
  bare?: boolean
  /** Feature 008: the floating window's monitor, filling a small window; `fontPx` comes from the window's size. */
  compact?: boolean
  /** Text size in px instead of the saved font size (the floating window scales it with its width). */
  fontPx?: number
}>()

const { t } = useI18n()
const column = ref<HTMLElement>()
const glass = ref<HTMLElement>()
const layout = ref<ReaderLayout>({ tops: [], heights: [], lineH: 0 })
const blocks = computed(() => props.units ?? props.paragraphs.map(p => splitPhrases(p)))
/** Every phrase in reading order with its paragraph, its place in the script and the pause that follows. */
const flat = computed(() => {
  let at = 0
  return blocks.value.flatMap((u, pi) => u.map((p, i) => {
    at += p.words
    return { ...p, pi, last: i === u.length - 1, end: at }
  }))
})
/** Timeline of the phrases, so the view steps from one block to the next. */
const phraseTl = computed(() => buildTimeline(flat.value.map(p => p.words)))
/** The heard word's characters inside phrase `i`, or null when it is in another phrase. */
function saidIn(i: number) {
  const p = flat.value[i]!
  const k = (props.saidWord ?? -1) - (p.end - p.words)
  return k >= 0 && k < p.words ? wordRange(p.text, k) : null
}
const current = computed(() => paragraphOfProgress(phraseTl.value, props.progress))
const glassH = ref(0)
/** Ease between positions only after the web font is in, so the first layout doesn't visibly slide. */
const ready = ref(false)

function measure() {
  const col = column.value
  if (!col) return
  const ps = [...col.querySelectorAll<HTMLElement>('.reader-surface__ph')]
  // The column may live in the floating window's document: measure with that window.
  const view = col.ownerDocument.defaultView ?? window
  const lh = Number.parseFloat(view.getComputedStyle(col).lineHeight) || 0
  layout.value = { tops: ps.map(p => p.offsetTop), heights: ps.map(p => p.offsetHeight), lineH: lh }
  glassH.value = glass.value?.clientHeight ?? 0
}

let ro: ResizeObserver | undefined
onMounted(() => {
  const view = column.value?.ownerDocument.defaultView ?? window
  ro = new view.ResizeObserver(() => measure())
  if (column.value) ro.observe(column.value)
  if (glass.value) ro.observe(glass.value)
  measure()
  // Web fonts change line metrics once they load.
  const settle = () => {
    measure()
    requestAnimationFrame(() => (ready.value = true))
  }
  const fonts = column.value?.ownerDocument.fonts
  if (fonts) fonts.ready.then(settle).catch(settle)
  else settle()
})
onBeforeUnmount(() => ro?.disconnect())
watch(() => [props.paragraphs, props.units, props.settings.fontSize, props.settings.lineWidth, props.fontPx], () => nextTick(measure), { deep: true })

const y = computed(() => progressToY(phraseTl.value, layout.value, props.progress))
/** The block being read starts a little above the middle of the glass, so what comes next stays in view. */
const readingTop = computed(() => Math.round(glassH.value * 0.3))
const shift = computed(() => readingTop.value - y.value)
/** Padding of the band around the block: a fifth of a line, less than the gap between blocks. */
const bandPad = computed(() => Math.round(layout.value.lineH * 0.2))
const bandStyle = computed(() => ({
  insetBlockStart: `${readingTop.value - bandPad.value}px`,
  blockSize: `${(layout.value.heights[current.value] ?? layout.value.lineH) + bandPad.value * 2}px`,
}))

const fontPx = computed(() => props.fontPx ?? FONT_PX[props.settings.fontSize])
const linePx = computed(() => LINE_PX[props.settings.lineWidth])

const nf = computed(() => new Intl.NumberFormat('en'))
/** Position bars: one per paragraph, capped so long scripts still fit the housing. */
const bars = computed(() => {
  const n = props.paragraphs.length
  const max = 12
  if (n <= max) return Array.from({ length: n }, (_, i) => (i < props.paragraph ? 'done' : i === props.paragraph ? 'now' : 'next'))
  const at = Math.round((props.paragraph / Math.max(1, n - 1)) * (max - 1))
  return Array.from({ length: max }, (_, i) => (i < at ? 'done' : i === at ? 'now' : 'next'))
})

defineExpose({ measure })
</script>

<template>
  <section class="reader-surface" :class="{ 'reader-surface--bare': bare, 'reader-surface--compact': compact }" :aria-label="t('reader.position')">
    <div class="reader-surface__row">
      <p class="reader-surface__where" aria-live="polite">{{ t('library.paragraphOf', { n: nf.format(paragraph + 1), total: nf.format(paragraphs.length) }) }}</p>
      <div class="reader-surface__row-end">
        <slot name="row-end" />
        <div v-if="!bare" class="reader-surface__bars" aria-hidden="true"><i v-for="(b, i) in bars" :key="i" :class="`is-${b}`" /></div>
      </div>
    </div>
    <div ref="glass" class="ui-glass ui-glass--framed ui-glass--clip reader-surface__glass" :style="{ '--fs': `${fontPx}`, '--lw': `${linePx}px` }">
      <div class="reader-surface__band" :class="{ 'is-smooth': smooth && ready }" :style="bandStyle" aria-hidden="true" />
      <div class="reader-surface__mirror" :class="{ 'is-mirrored': settings.mirror }">
        <div
          ref="column"
          class="reader-surface__column"
          :class="{ 'is-smooth': smooth && ready }"
          :dir="direction"
          :style="{ transform: `translate3d(0, ${shift}px, 0)` }"
        >
          <template v-for="(p, i) in flat" :key="i">
            <p v-if="p.note" class="reader-surface__nt" :class="{ 'is-on': i === current }">
              <UiGlyph name="edit" :size="14" /><span class="reader-surface__nt-text" dir="auto">{{ p.note }}</span>
            </p>
            <p
              class="reader-surface__ph"
              :class="{
                'is-now': i === current,
                'is-past': i < current,
                'is-end': p.last,
                'is-li': p.block?.kind === 'li',
                'is-quote': p.block?.kind === 'quote',
                'is-poem': p.block?.kind === 'poem',
              }"
              :aria-current="i === current ? 'true' : undefined"
            ><span v-if="p.block?.kind === 'li' && p.block.first" class="reader-surface__li" aria-hidden="true">{{ p.block.style === 'ol' ? `${nf.format(p.block.n)}.` : '•' }}</span><template v-if="p.block?.kind === 'poem'"><template v-for="(half, h) in versePieces(p.text, p.emph, saidIn(i), p.bold)" :key="h"><span v-if="h === 1" class="reader-surface__sep" aria-hidden="true">*</span><span class="reader-surface__half" :class="{ 'is-whole': !verseSplit(p.text) }"><template v-for="(piece, k) in half" :key="k"><mark v-if="piece.emph" class="reader-surface__em" :class="{ 'reader-surface__said': piece.said, 'reader-surface__b': piece.bold }">{{ piece.text }}</mark><span v-else-if="piece.said || piece.bold" :class="{ 'reader-surface__said': piece.said, 'reader-surface__b': piece.bold }">{{ piece.text }}</span><template v-else>{{ piece.text }}</template></template></span></template></template><template v-else><template v-for="(piece, k) in markedPieces(p.text, p.emph, saidIn(i), p.bold)" :key="k"><mark v-if="piece.emph" class="reader-surface__em" :class="{ 'reader-surface__said': piece.said, 'reader-surface__b': piece.bold }">{{ piece.text }}</mark><span v-else-if="piece.said || piece.bold" :class="{ 'reader-surface__said': piece.said, 'reader-surface__b': piece.bold }">{{ piece.text }}</span><template v-else>{{ piece.text }}</template></template></template></p>
            <p v-if="p.pause" class="reader-surface__pz" :class="{ 'is-hold': holdAt === p.end }" aria-hidden="true">
              <UiGlyph name="pause" :size="14" />{{ t('reader.pauseMark', { s: nf.format(p.pause) }) }}
            </p>
          </template>
        </div>
      </div>
      <slot />
    </div>
  </section>
</template>
