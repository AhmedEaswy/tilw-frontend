<script setup lang="ts">
/**
 * Script page from "Script editor" (6:19, phone 6:21): title, rule, body, word/paragraph footer.
 *
 * The body is a plain <textarea> laid over a "backdrop" that renders the same text invisibly with
 * highlights behind it: the paragraph being edited ("Opening line" in Figma), search matches, and
 * delivery marks (emphasis background, pause chip, note underline — interim visuals for G7).
 * Both layers share font, padding and wrapping, and the backdrop sets the height, so they stay aligned.
 *
 * While dictated words wait to be confirmed (`pending`), the textarea holds them read-only and turns its text
 * transparent, and the backdrop draws the visible text with the waiting words in gray.
 */
import type { DeliveryMark } from '~/services/types'

const props = defineProps<{
  title: string
  body: string
  marks: DeliveryMark[]
  direction: 'rtl' | 'ltr'
  matches: { start: number; end: number }[]
  activeMatch: number
  words: number
  paragraphs: number
  /** Release 2 (R2-3): text, title and marks can't be changed. */
  readOnly?: boolean
  /** Dictated words not yet confirmed: they would replace `start`–`end` of the body. */
  pending?: { start: number; end: number; text: string } | null
}>()
const emit = defineEmits<{
  'update:title': [v: string]
  'update:body': [v: string]
  'selection': [range: { start: number; end: number }]
  'keys': [e: KeyboardEvent]
  'add-mark': [m: Omit<DeliveryMark, 'id'>]
  'remove-mark': [id: string]
}>()

const { t, locale } = useI18n()
const area = ref<HTMLTextAreaElement>()
const sheet = ref<HTMLElement>()
const backdrop = ref<HTMLElement>()
const bar = ref<{ el: HTMLElement | undefined }>()
const caret = ref(0)
const range = ref({ start: 0, end: 0 })
const focused = ref(false)
/** Where the marks toolbar goes (inside the sheet), or null when it is hidden. */
const barAt = ref<{ x: number; y: number } | null>(null)
const sheetW = ref(0)
const dismissed = ref(false)

function track() {
  const el = area.value
  if (!el) return
  caret.value = el.selectionStart
  if (range.value.start !== el.selectionStart || range.value.end !== el.selectionEnd) {
    dismissed.value = false
    range.value = { start: el.selectionStart, end: el.selectionEnd }
    emit('selection', range.value)
  }
  placeBar()
}

/** The text node and offset in the backdrop that hold a character position of the body. */
function pointAt(pos: number): { node: Node; offset: number } | null {
  const root = backdrop.value
  if (!root) return null
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  let left = pos
  let last: Text | null = null
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    last = n
    if (left <= n.data.length) return { node: n, offset: left }
    left -= n.data.length
  }
  return last ? { node: last, offset: last.data.length } : null
}

/** Put the toolbar above the first line of the selection, inside the sheet. */
function placeBar() {
  const { start, end } = range.value
  const host = sheet.value
  if (!host || end <= start || !props.body.slice(start, end).trim()) return void (barAt.value = null)
  const a = pointAt(start)
  const b = pointAt(end)
  if (!a || !b) return void (barAt.value = null)
  const r = document.createRange()
  r.setStart(a.node, a.offset)
  r.setEnd(b.node, b.offset)
  const first = r.getClientRects()[0]
  if (!first) return void (barAt.value = null)
  const box = host.getBoundingClientRect()
  sheetW.value = box.width
  barAt.value = { x: first.left - box.left + first.width / 2, y: first.top - box.top }
}
const barShown = computed(() => !!barAt.value && !dismissed.value && (focused.value || barFocus.value))
const barFocus = ref(false)
function onBlur(e: FocusEvent) {
  // The note field takes focus inside the toolbar, and the toolbar stays; anywhere else hides it.
  if (bar.value?.el?.contains(e.relatedTarget as Node | null)) barFocus.value = true
  focused.value = false
}
watch(() => [props.body, props.marks], () => nextTick(placeBar), { deep: true })

const current = computed(() => {
  const ranges = paragraphRanges(props.body)
  return ranges[paragraphAt(props.body, caret.value)] ?? null
})

interface Seg { text: string; cls: string[]; pause?: string; note?: string }

/** Split the body at every highlight boundary and tag each piece with its classes. */
/** What the textarea holds: the body, with any waiting words in place. */
const shown = computed(() => {
  const p = props.pending
  return p ? props.body.slice(0, p.start) + p.text + props.body.slice(p.end) : props.body
})

const segments = computed<Seg[]>(() => {
  const text = props.body
  const layers: { start: number; end: number; cls: string }[] = []
  if (current.value) layers.push({ ...current.value, cls: 'editor-canvas__para' })
  props.matches.forEach((m, i) => layers.push({ ...m, cls: i === props.activeMatch ? 'editor-canvas__hit is-active' : 'editor-canvas__hit' }))
  for (const m of props.marks) {
    if (m.type === 'emphasis') layers.push({ start: m.start, end: m.end, cls: 'editor-canvas__emph' })
    if (m.type === 'note') layers.push({ start: m.start, end: m.end, cls: 'editor-canvas__note' })
  }
  const pauses = props.marks.filter(m => m.type === 'pause')
  const cuts = new Set<number>([0, text.length])
  layers.forEach(l => (cuts.add(l.start), cuts.add(l.end)))
  pauses.forEach(p => cuts.add(p.start))
  const wait = props.pending
  if (wait) {
    cuts.add(wait.start)
    cuts.add(wait.end)
  }
  const points = [...cuts].filter(x => x >= 0 && x <= text.length).sort((a, b) => a - b)

  const out: Seg[] = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!
    for (const p of pauses) if (p.start === a) out.push({ text: '', cls: ['editor-canvas__pz'], pause: t('editor.marks.pauseChip', { s: p.pauseSec ?? 1 }) })
    if (wait && a === wait.start && wait.text) out.push({ text: wait.text, cls: ['editor-canvas__pending'] })
    const b = points[i + 1]
    if (b === undefined || b === a || (wait && a >= wait.start && b <= wait.end)) continue
    const cls = layers.filter(l => l.start <= a && l.end >= b).map(l => l.cls)
    const note = props.marks.find(m => m.type === 'note' && m.start <= a && m.end >= b)?.note
    out.push({ text: text.slice(a, b), cls, note })
  }
  return out
})

const nf = computed(() => new Intl.NumberFormat(localeTag(locale.value, { digits: 'arab' })))

/** Select a range in the body and scroll it into view (used by search and the marks list). */
function select(start: number, end: number) {
  const el = area.value
  if (!el) return
  el.focus({ preventScroll: true })
  el.setSelectionRange(start, end)
  track()
  nextTick(() => {
    document.querySelector('.editor-canvas .editor-canvas__hit.is-active, .editor-canvas .sel-target')?.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  })
}
function onAreaKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && barShown.value) {
    dismissed.value = true
    return
  }
  emit('keys', e)
}
// Keep the newest waiting words in view while talking.
watch(() => props.pending?.text, v => v && nextTick(() => backdrop.value?.querySelector('.editor-canvas__pending')?.scrollIntoView({ block: 'nearest' })))
defineExpose({ select, focus: () => area.value?.focus({ preventScroll: true }) })
</script>

<template>
  <article class="editor-canvas" :dir="direction">
    <input
      class="editor-canvas__title"
      :value="title"
      :aria-label="t('library.titleLabel')"
      :maxlength="120"
      :readonly="readOnly"
      dir="auto"
      @input="emit('update:title', ($event.target as HTMLInputElement).value)"
    >
    <div ref="sheet" class="editor-canvas__sheet" :class="{ 'is-dictating': pending }">
      <MarksToolbar
        v-if="barShown && barAt && !readOnly && !pending"
        ref="bar"
        :selection="range"
        :marks="marks"
        :at="barAt"
        :limit="sheetW"
        @focus-in="barFocus = $event"
        @add="m => (emit('add-mark', m), area?.focus())"
        @remove="id => (emit('remove-mark', id), area?.focus())"
        @close="dismissed = true; area?.focus()"
      />
      <div ref="backdrop" class="editor-canvas__backdrop" aria-hidden="true"><template v-for="(s, i) in segments" :key="i"><span v-if="s.pause" class="editor-canvas__pz" :data-label="s.pause" /><span v-else :class="s.cls" :title="s.note">{{ s.text }}</span></template>{{ '\n ' }}</div>
      <textarea
        ref="area"
        class="editor-canvas__area"
        :value="shown"
        data-dictation-enter
        :aria-label="t('editor.bodyLabel')"
        :placeholder="t('editor.bodyPlaceholder')"
        :spellcheck="!readOnly"
        :readonly="readOnly || !!pending"
        :aria-readonly="readOnly || undefined"
        @input="emit('update:body', ($event.target as HTMLTextAreaElement).value); track()"
        @keyup="track"
        @click="track"
        @select="track"
        @focus="focused = true; track()"
        @blur="onBlur"
        @keydown="onAreaKey"
      />
    </div>
    <footer class="editor-canvas__count">
      <span>{{ nf.format(words) }} {{ unitFor(words, 'word', locale) }}&nbsp;&nbsp;·&nbsp;&nbsp;{{ nf.format(paragraphs) }} {{ unitFor(paragraphs, 'paragraph', locale) }}</span>
      <slot name="tools" />
    </footer>
  </article>
</template>
