<script setup lang="ts">
/**
 * A script's paragraphs with its delivery marks, read-only, in the reader's look, so a format suggestion is judged
 * as it will read (spec 005 US1):
 * emphasis in bold accent, a pause as a small chip where it falls, a note as a chip after its words with the words
 * underlined. Feature 012: bold in heavy ink, list lines with their bullet or number, quoted lines with a bar, and
 * verses with their two halves side by side, as the prompter draws them. The text direction follows the script.
 */
import type { DeliveryMark, FormatEdit } from '~/services/types'
import type { UndoneEdit } from '~/utils/formatEdits'
import { paragraphRanges } from '~/utils/marks'

/**
 * `edits`: word changes to underline; `undone`: changes put back to the original, dotted in grey. Hovering, focusing
 * or pressing either shows a tooltip with the other version and its action; the action emits `edit` with the change's
 * id, and the drawer switches it. Without `toggle` (an earlier try) the tooltip only tells.
 */
const props = withDefaults(defineProps<{ body: string; marks: DeliveryMark[]; direction?: 'auto' | 'rtl' | 'ltr'; edits?: FormatEdit[]; undone?: UndoneEdit[]; toggle?: boolean }>(), { toggle: true })
const emit = defineEmits<{ edit: [id: string] }>()
const { t } = useI18n()

interface Seg { text: string; emph: boolean; note: boolean; bold: boolean; pause?: number; noteLabel?: string; edit?: FormatEdit; removed?: boolean; undone?: UndoneEdit; marker?: boolean }
interface Line { segs: Seg[][]; block?: { kind: 'li'; label: string } | { kind: 'quote' } | { kind: 'poem' } }

const nf = new Intl.NumberFormat('en')

/**
 * One line of a paragraph, cut at every mark boundary. With `verse`, its segments are split into two halves at the
 * verse separator (a tab, or a run of spaces; see verseSplit).
 */
function line(a0: number, b0: number, verse = false): Seg[][] {
  const marks = props.marks.filter(m => m.start <= b0 && m.end >= a0)
  const cuts = new Set<number>([a0, b0])
  for (const m of marks) {
    if (m.start > a0 && m.start < b0) cuts.add(m.start)
    if (m.end > a0 && m.end < b0) cuts.add(m.end)
  }
  for (const e of [...(props.edits ?? []), ...(props.undone ?? [])]) {
    if (e.start > a0 && e.start < b0) cuts.add(e.start)
    if (e.end > a0 && e.end < b0) cuts.add(e.end)
  }
  const split = verse ? verseSplit(props.body.slice(a0, b0)) : null
  const gap = split ? { start: a0 + split.start, end: a0 + split.end } : null
  if (gap) {
    cuts.add(gap.start)
    cuts.add(gap.end)
  }
  const points = [...cuts].sort((a, b) => a - b)
  const halves: Seg[][] = [[]]
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!
    for (const p of marks.filter(m => m.type === 'pause' && m.start === a && a > a0)) halves.at(-1)!.push({ text: '', emph: false, note: false, bold: false, pause: p.pauseSec ?? 1 })
    // Words the formatter removed: shown struck through where they were, pressing one puts them back.
    for (const e of (props.edits ?? []).filter(x => x.start === x.end && x.start === a && (a > a0 || a0 === 0))) halves.at(-1)!.push({ text: e.original, emph: false, note: false, bold: false, edit: e, removed: true })
    // Words the formatter added that were put back out: a small mark where they were, to add them again.
    for (const u of (props.undone ?? []).filter(x => x.start === x.end && x.start === a && (a > a0 || a0 === 0))) halves.at(-1)!.push({ text: '', emph: false, note: false, bold: false, undone: u, marker: true })
    const b = points[i + 1]
    if (b === undefined) break
    if (gap && a === gap.start) {
      halves.push([])
      continue
    }
    const inside = (type: DeliveryMark['type']) => marks.find(m => m.type === type && m.start <= a && m.end >= b)
    const edit = props.edits?.find(e => e.start <= a && e.end >= b && e.end > e.start)
    const undone = edit ? undefined : props.undone?.find(u => u.start <= a && u.end >= b && u.end > u.start)
    halves.at(-1)!.push({ text: props.body.slice(a, b), emph: !!inside('emphasis'), note: !!inside('note'), bold: !!inside('bold'), edit, undone })
    for (const n of marks.filter(m => m.type === 'note' && m.end === b)) halves.at(-1)!.push({ text: '', emph: false, note: false, bold: false, noteLabel: n.note ?? '' })
  }
  return halves
}

const paragraphs = computed<Line[][]>(() => paragraphRanges(props.body).map((r) => {
  const out: Line[] = []
  let at = r.start
  const numbers = new Map<string, number>()
  while (at <= r.end) {
    const nl = props.body.indexOf('\n', at)
    const end = nl < 0 || nl > r.end ? r.end : nl
    const blk = props.marks.find(m => (m.type === 'list' || m.type === 'quote' || m.type === 'poem') && m.start <= at && m.end >= end && end > at)
    let block: Line['block']
    if (blk?.type === 'list') {
      const n = (numbers.get(blk.id) ?? 0) + 1
      numbers.set(blk.id, n)
      block = { kind: 'li', label: blk.listStyle === 'ol' ? `${nf.format(n)}.` : '•' }
    } else if (blk) {
      block = { kind: blk.type as 'quote' | 'poem' }
    }
    const segs = line(at, end, blk?.type === 'poem')
    out.push({ segs, block })
    if (nl < 0 || nl >= r.end) break
    at = nl + 1
  }
  return out
}))

// ---------- the tooltip on a changed word ----------
const root = ref<HTMLElement>()
const tip = ref<{ seg: Seg; x: number; y: number; below: boolean } | null>(null)
let hideTimer: ReturnType<typeof setTimeout> | undefined
function showTip(seg: Seg, e: Event) {
  clearTimeout(hideTimer)
  const el = e.currentTarget as HTMLElement
  const box = root.value?.getBoundingClientRect()
  if (!box) return
  const r = el.getBoundingClientRect()
  // Above the word, unless that would leave the preview's top.
  const below = r.top - box.top < 70
  tip.value = { seg, x: r.left + r.width / 2 - box.left, y: below ? r.bottom - box.top + 6 : r.top - box.top - 6, below }
}
/** A short delay, so the pointer can move from the word into the tooltip. */
function hideTipSoon() {
  clearTimeout(hideTimer)
  hideTimer = setTimeout(() => (tip.value = null), 180)
}
function keepTip() {
  clearTimeout(hideTimer)
}
function act() {
  const s = tip.value?.seg
  const id = s?.edit?.id ?? s?.undone?.id
  tip.value = null
  if (id) emit('edit', id)
}
onBeforeUnmount(() => clearTimeout(hideTimer))
const tipText = computed(() => {
  const s = tip.value?.seg
  if (!s) return { label: '', word: '', action: '' }
  if (s.undone) {
    return s.undone.word
      ? { label: t('ai.format.edit.suggested'), word: s.undone.word, action: t('ai.format.edit.reapply') }
      : { label: t('ai.format.edit.removed'), word: '', action: t('ai.format.edit.reapply') }
  }
  const e = s.edit!
  if (s.removed) return { label: t('ai.format.edit.removed'), word: e.original, action: t('ai.format.edit.revert') }
  return e.original
    ? { label: t('ai.format.edit.was'), word: e.original, action: t('ai.format.edit.revert') }
    : { label: t('ai.format.edit.added'), word: '', action: t('ai.format.edit.revert') }
})
</script>

<template>
  <article ref="root" class="marked-preview" :dir="direction ?? 'auto'">
    <div v-for="(lines, i) in paragraphs" :key="i" class="marked-preview__para" dir="auto">
      <p
        v-for="(ln, k) in lines"
        :key="k"
        class="marked-preview__line"
        :class="{ 'is-li': ln.block?.kind === 'li', 'is-quote': ln.block?.kind === 'quote', 'is-poem': ln.block?.kind === 'poem' }"
      >
        <span v-if="ln.block?.kind === 'li'" class="marked-preview__li" aria-hidden="true">{{ ln.block.label }}</span>
        <template v-for="(half, h) in ln.segs" :key="h">
          <span v-if="h === 1" class="marked-preview__sep" aria-hidden="true">*</span>
          <span :class="{ 'marked-preview__half': ln.block?.kind === 'poem', 'is-whole': ln.block?.kind === 'poem' && ln.segs.length === 1 }">
            <template v-for="(s, j) in half" :key="j">
              <span v-if="s.pause !== undefined" class="marked-preview__chip marked-preview__chip--pause">{{ t('ai.format.pause', { s: s.pause }) }}</span>
              <span v-else-if="s.noteLabel !== undefined" class="marked-preview__chip marked-preview__chip--note">{{ t('ai.format.noteMark', { note: s.noteLabel }) }}</span>
              <button
                v-else-if="s.edit"
                type="button"
                class="marked-preview__edit"
                :class="[`is-${s.edit.kind}`, { 'is-removed': s.removed, 'marked-preview__emph': s.emph, 'marked-preview__bold': s.bold }]"
                :aria-label="s.removed ? t('ai.format.changes.undoRemoved', { word: s.text }) : s.edit.original ? t('ai.format.changes.undoOne', { word: s.text, was: s.edit.original }) : t('ai.format.changes.undoAdded', { word: s.text })"
                :aria-expanded="tip?.seg === s"
                data-testid="format-edit"
                @mouseenter="showTip(s, $event)"
                @mouseleave="hideTipSoon"
                @focus="showTip(s, $event)"
                @blur="hideTipSoon"
                @click="showTip(s, $event)"
              >{{ s.text }}</button>
              <button
                v-else-if="s.undone"
                type="button"
                class="marked-preview__edit is-undone"
                :class="{ 'is-marker': s.marker, 'marked-preview__emph': s.emph, 'marked-preview__bold': s.bold }"
                :aria-label="s.undone.word ? t('ai.format.edit.reapplyOne', { word: s.text, next: s.undone.word }) : t('ai.format.edit.reapply')"
                :aria-expanded="tip?.seg === s"
                data-testid="format-undone"
                @mouseenter="showTip(s, $event)"
                @mouseleave="hideTipSoon"
                @focus="showTip(s, $event)"
                @blur="hideTipSoon"
                @click="showTip(s, $event)"
              >{{ s.marker ? '+' : s.text }}</button>
              <strong v-else-if="s.emph" class="marked-preview__emph" :class="{ 'marked-preview__noted': s.note, 'marked-preview__bold': s.bold }">{{ s.text }}</strong>
              <span v-else :class="{ 'marked-preview__noted': s.note, 'marked-preview__bold': s.bold }">{{ s.text }}</span>
            </template>
          </span>
        </template>
      </p>
    </div>
    <div
      v-if="tip"
      class="marked-preview__tip"
      :class="{ 'is-below': tip.below }"
      :style="{ left: `${tip.x}px`, top: `${tip.y}px` }"
      role="tooltip"
      data-testid="format-edit-tip"
      @mouseenter="keepTip"
      @mouseleave="hideTipSoon"
      @focusin="keepTip"
      @focusout="hideTipSoon"
    >
      <span class="marked-preview__tip-label">{{ tipText.label }}<template v-if="tipText.word">:</template></span>
      <b v-if="tipText.word" dir="auto">{{ tipText.word }}</b>
      <button v-if="toggle" type="button" data-testid="format-edit-action" @click="act">{{ tipText.action }}</button>
    </div>
  </article>
</template>
