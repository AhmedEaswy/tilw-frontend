<script setup lang="ts">
/**
 * A script's paragraphs with its delivery marks, read-only, in the reader's look, so a format suggestion is judged
 * as it will read (spec 005 US1):
 * emphasis in bold accent, a pause as a small chip where it falls, a note as a chip after its words with the words
 * underlined. Feature 012: bold in heavy ink, list lines with their bullet or number, quoted lines with a bar, and
 * verses with their two halves side by side, as the prompter draws them. The text direction follows the script.
 */
import type { DeliveryMark, FormatEdit } from '~/services/types'
import { paragraphRanges } from '~/utils/marks'

/** `edits`: word changes to underline; pressing one emits `edit` with its id (the drawer undoes it). */
const props = defineProps<{ body: string; marks: DeliveryMark[]; direction?: 'auto' | 'rtl' | 'ltr'; edits?: FormatEdit[] }>()
const emit = defineEmits<{ edit: [id: string] }>()
const { t } = useI18n()

interface Seg { text: string; emph: boolean; note: boolean; bold: boolean; pause?: number; noteLabel?: string; edit?: FormatEdit }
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
  for (const e of props.edits ?? []) {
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
    const b = points[i + 1]
    if (b === undefined) break
    if (gap && a === gap.start) {
      halves.push([])
      continue
    }
    const inside = (type: DeliveryMark['type']) => marks.find(m => m.type === type && m.start <= a && m.end >= b)
    const edit = props.edits?.find(e => e.start <= a && e.end >= b && e.end > e.start)
    halves.at(-1)!.push({ text: props.body.slice(a, b), emph: !!inside('emphasis'), note: !!inside('note'), bold: !!inside('bold'), edit })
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
</script>

<template>
  <article class="marked-preview" :dir="direction ?? 'auto'">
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
                :class="[`is-${s.edit.kind}`, { 'marked-preview__emph': s.emph, 'marked-preview__bold': s.bold }]"
                :title="t('ai.format.changes.was', { word: s.edit.original })"
                :aria-label="t('ai.format.changes.undoOne', { word: s.text, was: s.edit.original })"
                data-testid="format-edit"
                @click="emit('edit', s.edit.id)"
              >{{ s.text }}</button>
              <strong v-else-if="s.emph" class="marked-preview__emph" :class="{ 'marked-preview__noted': s.note, 'marked-preview__bold': s.bold }">{{ s.text }}</strong>
              <span v-else :class="{ 'marked-preview__noted': s.note, 'marked-preview__bold': s.bold }">{{ s.text }}</span>
            </template>
          </span>
        </template>
      </p>
    </div>
  </article>
</template>
