<script setup lang="ts">
/**
 * A script's paragraphs with its delivery marks, read-only, in the reader's look, so a format suggestion is judged
 * as it will read (spec 005 US1):
 * emphasis in bold accent, a pause as a small chip where it falls, a note as a chip after its words with the words
 * underlined. The text direction follows the script.
 */
import type { DeliveryMark } from '~/services/types'
import { paragraphRanges } from '~/utils/marks'

const props = defineProps<{ body: string; marks: DeliveryMark[]; direction?: 'auto' | 'rtl' | 'ltr' }>()
const { t } = useI18n()

interface Seg { text: string; emph: boolean; note: boolean; pause?: number; noteLabel?: string }

const paragraphs = computed(() => paragraphRanges(props.body).map((r) => {
  const marks = props.marks.filter(m => m.start <= r.end && m.end >= r.start)
  const cuts = new Set<number>([r.start, r.end])
  for (const m of marks) {
    if (m.start > r.start && m.start < r.end) cuts.add(m.start)
    if (m.end > r.start && m.end < r.end) cuts.add(m.end)
  }
  const points = [...cuts].sort((a, b) => a - b)
  const segs: Seg[] = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!
    for (const p of marks.filter(m => m.type === 'pause' && m.start === a && a > r.start)) segs.push({ text: '', emph: false, note: false, pause: p.pauseSec ?? 1 })
    const b = points[i + 1]
    if (b === undefined) break
    const inside = (type: DeliveryMark['type']) => marks.find(m => m.type === type && m.start <= a && m.end >= b)
    segs.push({ text: props.body.slice(a, b), emph: !!inside('emphasis'), note: !!inside('note') })
    for (const n of marks.filter(m => m.type === 'note' && m.end === b)) segs.push({ text: '', emph: false, note: false, noteLabel: n.note ?? '' })
  }
  return segs
}))
</script>

<template>
  <article class="marked-preview" :dir="direction ?? 'auto'">
    <p v-for="(segs, i) in paragraphs" :key="i" class="marked-preview__para" dir="auto">
      <template v-for="(s, j) in segs" :key="j">
        <span v-if="s.pause !== undefined" class="marked-preview__chip marked-preview__chip--pause">{{ t('ai.format.pause', { s: s.pause }) }}</span>
        <span v-else-if="s.noteLabel !== undefined" class="marked-preview__chip marked-preview__chip--note">{{ t('ai.format.noteMark', { note: s.noteLabel }) }}</span>
        <strong v-else-if="s.emph" class="marked-preview__emph" :class="{ 'marked-preview__noted': s.note }">{{ s.text }}</strong>
        <span v-else :class="{ 'marked-preview__noted': s.note }">{{ s.text }}</span>
      </template>
    </p>
  </article>
</template>
