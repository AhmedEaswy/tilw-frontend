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
import type { BlockChoice, MarkChange } from '~/utils/marks'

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
  /** Feature 012: remove and add marks as one step (bold toggles, block changes). */
  'change-marks': [change: MarkChange]
  /** Feature 012: make the selection's whole lines a block (null removes it). */
  'set-block': [b: { sel: { start: number; end: number }; choice: BlockChoice }]
  /** Feature 012: add an empty verse after the verse line ending at `lineEnd`, inside its poem. */
  'add-verse': [lineEnd: number]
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
  // From the ink layer, so the toolbar sits over a centred verse's drawn letters (elsewhere they match the textarea's).
  const r = inkRange(start, end)
  if (!r) return void (barAt.value = null)
  const first = [...r.getClientRects()].find(x => x.width > 0)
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

/**
 * `at` is where the piece starts in the body. `bare`: the piece is on a verse drawn centred (see `verses`), so the
 * backdrop draws no highlight for it (the ink layer draws the verse, highlights included).
 */
interface Seg { text: string; cls: string[]; at: number; bare?: boolean; pause?: string; note?: string; gut?: { kind: 'li' | 'quote' | 'poem'; label: string } }

/**
 * Feature 012: verses (poem lines with a separator): where each starts and ends in the body, and its gap between the
 * two halves. Every verse is drawn centred in two columns around a * like the prompter, also while it is edited: the
 * caret and selection are then drawn on the centred letters (see the drawn caret below), and the mouse is mapped onto
 * them. Only a verse with dictated words waiting keeps the typing layout.
 */
interface Verse { start: number; end: number; gap: { start: number; end: number } }
const verses = computed<Verse[]>(() => {
  const text = props.body
  const out: Verse[] = []
  for (const m of props.marks) {
    if (m.type !== 'poem') continue
    for (let at = m.start; at < m.end;) {
      const nl = text.indexOf('\n', at)
      const end = nl < 0 || nl > m.end ? m.end : nl
      // Every line of a poem is a verse, also one without a separator yet (all of it is the first half) or one with
      // an empty half, so a verse never falls out of the poem's layout while it is typed.
      const gap = verseSplit(text.slice(at, end))
      if (end > at) out.push({ start: at, end, gap: gap ? { start: at + gap.start, end: at + gap.end } : { start: end, end } })
      at = end + 1
    }
  }
  return out
})
const editing = (v: Verse) => {
  const wait = props.pending
  return !!wait && wait.start <= v.end && wait.end >= v.start
}
/** Verses drawn centred, by start. */
const centred = computed(() => new Map(verses.value.filter(v => !editing(v)).map(v => [v.start, v])))
/** How many lines each centred verse takes in the typing layout, so its centred drawing takes the same height. */
const verseRows = ref(new Map<number, number>())
function measureVerses() {
  const next = new Map<number, number>()
  for (const v of verses.value) {
    const a = pointAt(v.start)
    const b = pointAt(v.end)
    if (!a || !b) continue
    const r = document.createRange()
    r.setStart(a.node, a.offset)
    r.setEnd(b.node, b.offset)
    const tops = new Set([...r.getClientRects()].filter(x => x.width > 0).map(x => Math.round(x.top)))
    next.set(v.start, Math.max(1, tops.size))
  }
  const same = next.size === verseRows.value.size && [...next].every(([k, n]) => verseRows.value.get(k) === n)
  if (!same) verseRows.value = next
}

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
    if (m.type === 'bold') layers.push({ start: m.start, end: m.end, cls: 'editor-canvas__bold' })
  }
  // Feature 012: the verse being edited shows its * in the middle of its gap (the centred ones draw theirs in ink).
  for (const v of verses.value) {
    if (!centred.value.has(v.start)) layers.push({ ...v.gap, cls: 'editor-canvas__vsep' })
  }
  const pauses = props.marks.filter(m => m.type === 'pause')
  // Feature 012: list, quote and poem lines get a marker in the gutter (the textarea can't show bullets or bars).
  const gutters = new Map<number, Seg['gut']>()
  for (const m of props.marks) {
    // A poem has no gutter marker: its verses show as two columns with a * between them.
    if (m.type !== 'list' && m.type !== 'quote') continue
    let n = 0
    for (let at = m.start; at <= m.end && at <= text.length;) {
      n++
      const kind = m.type === 'list' ? 'li' : m.type
      const label = m.type === 'list' ? (m.listStyle === 'ol' ? `${nf.value.format(n)}.` : '•') : ''
      gutters.set(at, { kind, label })
      const nl = text.indexOf('\n', at)
      if (nl < 0 || nl >= m.end) break
      at = nl + 1
    }
  }
  const cuts = new Set<number>([0, text.length])
  layers.forEach(l => (cuts.add(l.start), cuts.add(l.end)))
  pauses.forEach(p => cuts.add(p.start))
  gutters.forEach((_, at) => cuts.add(at))
  verses.value.forEach(v => [v.start, v.end, v.gap.start, v.gap.end].forEach(x => cuts.add(x)))
  const centredAt = (x: number) => [...centred.value.values()].some(v => x >= v.start && x < v.end)
  const wait = props.pending
  if (wait) {
    cuts.add(wait.start)
    cuts.add(wait.end)
  }
  const points = [...cuts].filter(x => x >= 0 && x <= text.length).sort((a, b) => a - b)

  const out: Seg[] = []
  for (let i = 0; i < points.length; i++) {
    const a = points[i]!
    const gut = gutters.get(a)
    if (gut) out.push({ text: '', cls: [`editor-canvas__gut editor-canvas__gut--${gut.kind}`], at: a, gut })
    for (const p of pauses) if (p.start === a && !centredAt(a)) out.push({ text: '', cls: ['editor-canvas__pz'], at: a, pause: t('editor.marks.pauseChip', { s: p.pauseSec ?? 1 }) })
    if (wait && a === wait.start && wait.text) out.push({ text: wait.text, cls: ['editor-canvas__pending'], at: a })
    const b = points[i + 1]
    if (b === undefined || b === a || (wait && a >= wait.start && b <= wait.end)) continue
    const cls = layers.filter(l => l.start <= a && l.end >= b).map(l => l.cls)
    const note = props.marks.find(m => m.type === 'note' && m.start <= a && m.end >= b)?.note
    out.push({ text: text.slice(a, b), cls, at: a, note, ...(centredAt(a) ? { bare: true } : {}) })
  }
  return out
})

const nf = computed(() => new Intl.NumberFormat(localeTag(locale.value, { digits: 'arab' })))

/**
 * The ink layer's pieces: plain pieces as they are, and each centred verse as one item with its two halves (the gap
 * is drawn as the *), as tall as its typing layout so every line below stays where the textarea has it.
 */
type InkItem = { kind: 'seg'; s: Seg } | { kind: 'verse'; key: number; halves: [Seg[], Seg[]]; rows: number; para: boolean }
const inkItems = computed<InkItem[]>(() => {
  const out: InkItem[] = []
  let verse = null as Extract<InkItem, { kind: 'verse' }> | null
  for (const s of segments.value) {
    const v = [...centred.value.values()].find(x => s.at >= x.start && s.at < x.end && (s.text || s.gut))
    if (!v || !s.text) {
      if (!v) verse = null
      if (!v) out.push({ kind: 'seg', s })
      continue
    }
    if (verse?.key !== v.start) {
      verse = { kind: 'verse', key: v.start, halves: [[], []], rows: verseRows.value.get(v.start) ?? 1, para: false }
      out.push(verse)
    }
    if (s.at >= v.gap.start && s.at < v.gap.end) continue
    verse.halves[s.at < v.gap.start ? 0 : 1].push(s)
    if (s.cls.includes('editor-canvas__para')) verse.para = true
  }
  return out
})
watch(segments, () => nextTick(measureVerses))

// ---------- feature 012: the caret and selection on centred verses ----------
// The textarea's own caret and selection sit where its (transparent) letters are, which is not where a centred verse
// is drawn. While the selection touches a centred verse, they are hidden and drawn here from the ink layer instead,
// and the mouse is mapped onto the drawn letters. The ink layer has every letter (also outside verses, where it lies
// exactly over the textarea's), each text piece tagged with where it starts in the body (`data-at`).
const ink = ref<HTMLElement>()

/** The ink text node and offset for a body position (a position in a verse's gap goes to the end of its first half). */
function inkPoint(pos: number): { node: Node; offset: number } | null {
  const spans = [...(ink.value?.querySelectorAll<HTMLElement>('[data-at]') ?? [])]
  let before: { node: Node; offset: number } | null = null
  for (const el of spans) {
    const node = el.firstChild
    if (!node) continue
    const at = Number(el.dataset.at)
    const len = (node.textContent ?? '').length
    if (pos >= at && pos < at + len) return { node, offset: pos - at }
    if (at + len <= pos) before = { node, offset: len }
  }
  return before
}
function inkRange(start: number, end: number): Range | null {
  const a = inkPoint(start)
  const b = inkPoint(end)
  if (!a || !b) return null
  const r = document.createRange()
  r.setStart(a.node, a.offset)
  r.setEnd(b.node, b.offset)
  return r
}
/** The selection touches a centred verse: draw the caret and selection here. */
const drawn = computed(() => {
  const { start, end } = range.value
  return focused.value && [...centred.value.values()].some(v => start <= v.end && end >= v.start)
})
const drawnCaret = ref<{ x: number; y: number; h: number } | null>(null)
const drawnSel = ref<{ x: number; y: number; w: number; h: number }[]>([])
function drawCaret() {
  const host = sheet.value
  if (!drawn.value || !host || !ink.value) {
    drawnCaret.value = null
    drawnSel.value = []
    return
  }
  const box = host.getBoundingClientRect()
  const lineH = Number.parseFloat(getComputedStyle(ink.value).lineHeight) || 40
  const { start, end } = range.value
  if (start === end) {
    // In an empty half there is no letter to measure: the caret goes to the middle of that half's column.
    const v = verseOf(start)
    const half = v ? halfOf(v, start) : 0
    const empty = v && (half === 0 ? v.gap.start === v.start : v.end === v.gap.end)
    const el = v && empty ? ink.value.querySelector<HTMLElement>(`.editor-canvas__verse[data-verse="${v.start}"]`) : null
    const col = el?.querySelectorAll<HTMLElement>('.editor-canvas__vhalf')[half]?.getBoundingClientRect()
    if (col) {
      drawnSel.value = []
      drawnCaret.value = { x: col.left + col.width / 2 - box.left, y: el!.getBoundingClientRect().top - box.top, h: lineH }
      return
    }
  }
  const r = inkRange(start, end)
  if (!r) return
  if (start === end) {
    drawnSel.value = []
    const rect = r.getBoundingClientRect()
    drawnCaret.value = { x: rect.left - box.left, y: rect.top - box.top - (lineH - rect.height) / 2, h: lineH }
    return
  }
  drawnCaret.value = null
  drawnSel.value = [...r.getClientRects()].filter(x => x.width > 0).map(x => ({ x: x.left - box.left, y: x.top - box.top, w: x.width, h: x.height }))
}
watch([range, segments, focused, verseRows], () => nextTick(drawCaret), { deep: true })

/** The centred verse a position is on (its line, both ends included), or undefined. */
function verseOf(pos: number): Verse | undefined {
  return [...centred.value.values()].find(v => pos >= v.start && pos <= v.end)
}
/** 0 for the first half (up to the separator), 1 for the second. */
const halfOf = (v: Verse, pos: number) => (pos <= v.gap.start ? 0 : 1)
/** The verse on the line right after (or before) one, when that line is a verse too. */
function nextVerse(v: Verse, step: 1 | -1): Verse | undefined {
  return step > 0 ? verseOf(v.end + 1) : v.start > 0 ? verseOf(v.start - 1) : undefined
}
/** Put the caret at a body position (after the body has been redrawn). */
function caretTo(pos: number) {
  const el = area.value
  if (!el) return
  el.setSelectionRange(pos, pos)
  track()
}

/** The body position under a point, from the ink layer (null when there is no text there). */
function indexAt(x: number, y: number): number | null {
  const el = area.value
  const layer = ink.value
  if (!el || !layer) return null
  // Hit-test the ink layer: the textarea is on top and the ink layer ignores the mouse, so swap them for one call.
  el.style.pointerEvents = 'none'
  layer.style.pointerEvents = 'auto'
  let node: Node | null = null
  let offset = 0
  const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
  if (doc.caretPositionFromPoint) {
    const p = doc.caretPositionFromPoint(x, y)
    if (p) ({ offsetNode: node, offset } = p)
  } else if (document.caretRangeFromPoint) {
    const p = document.caretRangeFromPoint(x, y)
    if (p) ({ startContainer: node, startOffset: offset } = p)
  }
  el.style.pointerEvents = ''
  layer.style.pointerEvents = ''
  const span = node?.nodeType === Node.TEXT_NODE ? node.parentElement : null
  if (!span?.dataset.at || !layer.contains(span)) return null
  return Number(span.dataset.at) + offset
}
/** The centred verse drawn under a point, and the body position for it (the nearer edge of the nearer half when the point is not on a letter). */
function verseHit(x: number, y: number): { verse: Verse; pos: number } | null {
  for (const el of ink.value?.querySelectorAll<HTMLElement>('.editor-canvas__verse') ?? []) {
    const b = el.getBoundingClientRect()
    if (y < b.top || y > b.bottom) continue
    const verse = centred.value.get(Number(el.dataset.verse))
    if (!verse) continue
    const at = indexAt(x, y)
    if (at !== null && at >= verse.start && at <= verse.end) return { verse, pos: at }
    const halves = [...el.querySelectorAll<HTMLElement>('.editor-canvas__vhalf')].map(h => h.getBoundingClientRect())
    const spans: [number, number][] = [[verse.start, verse.gap.start], [verse.gap.end, verse.end]]
    const dist = (h: DOMRect) => (x < h.left ? h.left - x : x > h.right ? x - h.right : 0)
    const i = halves.length > 1 && dist(halves[1]!) < dist(halves[0]!) ? 1 : 0
    const h = halves[i]
    if (!h) return { verse, pos: verse.end }
    const startEdge = props.direction === 'rtl' ? h.right : h.left
    const endEdge = props.direction === 'rtl' ? h.left : h.right
    return { verse, pos: Math.abs(x - startEdge) <= Math.abs(x - endEdge) ? spans[i]![0] : spans[i]![1] }
  }
  return null
}
/** A word around a body position (letters, digits and marks), for double-click. */
function wordAt(pos: number): [number, number] {
  const text = props.body
  const isWord = (c: string | undefined) => !!c && /[\p{L}\p{N}\p{M}'’-]/u.test(c)
  let a = pos
  let b = pos
  while (a > 0 && isWord(text[a - 1])) a--
  while (b < text.length && isWord(text[b])) b++
  return [a, b]
}
let anchor = 0
function onAreaDown(e: MouseEvent) {
  const el = area.value
  if (e.button !== 0 || !el || props.pending) return
  const hit = verseHit(e.clientX, e.clientY)
  if (!hit) return
  // On a centred verse the textarea would put the caret where its hidden letters are: place it on the drawn ones.
  e.preventDefault()
  el.focus({ preventScroll: true })
  if (e.detail === 2) {
    const [a, b] = wordAt(hit.pos)
    anchor = a
    el.setSelectionRange(a, b, 'forward')
    track()
    return
  }
  if (e.shiftKey) {
    const keep = el.selectionDirection === 'backward' ? el.selectionEnd : el.selectionStart
    anchor = keep
  } else {
    anchor = hit.pos
  }
  const select = (pos: number) => {
    el.setSelectionRange(Math.min(anchor, pos), Math.max(anchor, pos), pos < anchor ? 'backward' : 'forward')
    track()
  }
  select(hit.pos)
  const move = (ev: MouseEvent) => {
    const pos = verseHit(ev.clientX, ev.clientY)?.pos ?? indexAt(ev.clientX, ev.clientY)
    if (pos !== null && pos !== undefined) select(pos)
  }
  const up = () => {
    window.removeEventListener('mousemove', move)
    window.removeEventListener('mouseup', up)
  }
  window.addEventListener('mousemove', move)
  window.addEventListener('mouseup', up)
}
/** Keyboard selection changes (Shift+arrows) don't always send `select`: follow the document's selection too. */
function onSelectionChange() {
  if (document.activeElement === area.value) track()
}

let verseObserver: ResizeObserver | undefined
onMounted(() => {
  verseObserver = new ResizeObserver(() => {
    measureVerses()
    drawCaret()
  })
  if (sheet.value) verseObserver.observe(sheet.value)
  nextTick(measureVerses)
  document.addEventListener('selectionchange', onSelectionChange)
})
onBeforeUnmount(() => {
  verseObserver?.disconnect()
  document.removeEventListener('selectionchange', onSelectionChange)
})
/** Feature 012: list and quote lines get a start gutter for their markers; verses get their tab stops. */
const hasGutter = computed(() => props.marks.some(m => m.type === 'list' || m.type === 'quote'))
const hasPoem = computed(() => props.marks.some(m => m.type === 'poem'))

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
/**
 * Feature 012: keys inside a poem. Enter adds a new (empty) verse after the current one; Tab goes to the verse's second
 * half, then to the next verse's first half (adding a verse after the last one); Shift+Tab goes back; Up and Down go
 * to the same half of the verse above or below. Returns true when the key was handled.
 */
function verseKey(e: KeyboardEvent): boolean {
  const el = area.value
  if (!el || props.readOnly || props.pending || e.ctrlKey || e.metaKey || e.altKey) return false
  const pos = el.selectionDirection === 'backward' ? el.selectionStart : el.selectionEnd
  const v = verseOf(pos)
  if (!v) return false
  const half = halfOf(v, pos)
  const addVerse = () => {
    emit('add-verse', v.end)
    // The new verse is the line after this one: an empty first half, then its separator.
    nextTick(() => caretTo(v.end + 1))
  }
  if (e.key === 'Enter' && !e.shiftKey) {
    e.preventDefault()
    addVerse()
    return true
  }
  if (e.key === 'Tab') {
    e.preventDefault()
    if (!e.shiftKey) {
      if (half === 0) caretTo(v.gap.end)
      else {
        const n = nextVerse(v, 1)
        if (n) caretTo(n.start)
        else addVerse()
      }
    } else if (half === 1) {
      caretTo(v.start)
    } else {
      const p = nextVerse(v, -1)
      caretTo(p ? p.gap.end : v.start)
    }
    return true
  }
  if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && !e.shiftKey) {
    const t = nextVerse(v, e.key === 'ArrowUp' ? -1 : 1)
    if (!t) return false // off the poem: the textarea moves as usual
    e.preventDefault()
    const off = half === 0 ? pos - v.start : pos - v.gap.end
    caretTo(half === 0 ? Math.min(t.start + off, t.gap.start) : Math.min(t.gap.end + off, t.end))
    return true
  }
  return false
}

function onAreaKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && barShown.value) {
    dismissed.value = true
    return
  }
  if (verseKey(e)) return
  // Feature 012: Ctrl/⌘+B bold; Ctrl/⌘+Shift+8 bulleted list; Ctrl/⌘+Shift+7 numbered list.
  if ((e.ctrlKey || e.metaKey) && !e.altKey && !props.readOnly && !props.pending) {
    const sel = { start: area.value?.selectionStart ?? range.value.start, end: area.value?.selectionEnd ?? range.value.end }
    let change: MarkChange | null = null
    if (!e.shiftKey && e.key.toLowerCase() === 'b') change = toggleBold(props.marks, sel)
    else if (e.shiftKey && (e.code === 'Digit8' || e.code === 'Digit7')) {
      const style = e.code === 'Digit8' ? 'ul' : 'ol'
      const on = blockOn(props.marks, props.body, sel)
      e.preventDefault()
      emit('set-block', { sel, choice: on?.type === 'list' && on.listStyle === style ? null : { type: 'list', listStyle: style } })
      return
    }
    if (change) {
      e.preventDefault()
      emit('change-marks', change)
      return
    }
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
    <div ref="sheet" class="editor-canvas__sheet" :class="{ 'is-dictating': pending, 'has-gutter': hasGutter, 'has-poem': hasPoem }">
      <MarksToolbar
        v-if="barShown && barAt && !readOnly && !pending"
        ref="bar"
        :selection="range"
        :marks="marks"
        :at="barAt"
        :limit="sheetW"
        :body="body"
        @focus-in="barFocus = $event"
        @add="m => (emit('add-mark', m), area?.focus())"
        @remove="id => (emit('remove-mark', id), area?.focus())"
        @change="c => (emit('change-marks', c), area?.focus())"
        @block="c => (emit('set-block', { sel: range, choice: c }), area?.focus())"
        @close="dismissed = true; area?.focus()"
      />
      <div ref="backdrop" class="editor-canvas__backdrop" aria-hidden="true"><template v-for="(s, i) in segments" :key="i"><span v-if="s.gut" :class="s.cls" :data-label="s.gut.label" /><span v-else-if="s.pause" class="editor-canvas__pz" :data-label="s.pause" /><span v-else :class="s.bare ? undefined : s.cls" :title="s.note">{{ s.text }}</span></template>{{ '\n ' }}</div>
      <!-- The letters, above every highlight (so no highlight paints over a neighbouring letter) and under the textarea. -->
      <div ref="ink" class="editor-canvas__ink" aria-hidden="true"><template v-for="(it, i) in inkItems" :key="i"><span v-if="it.kind === 'verse'" class="editor-canvas__verse" :class="{ 'is-para': it.para }" :data-verse="it.key" :style="{ blockSize: `${it.rows}lh` }"><span class="editor-canvas__vhalf"><span v-for="(s, k) in it.halves[0]" :key="k" :class="s.cls" :data-at="s.at">{{ s.text }}</span></span><span class="editor-canvas__vstar">*</span><span class="editor-canvas__vhalf"><span v-for="(s, k) in it.halves[1]" :key="k" :class="s.cls" :data-at="s.at">{{ s.text }}</span></span></span><span v-else-if="it.s.gut" :class="it.s.cls" /><span v-else-if="it.s.pause" class="editor-canvas__pz" /><span v-else :class="it.s.cls" :data-at="it.s.at">{{ it.s.text }}</span></template>{{ '\n ' }}</div>
      <!-- The caret and selection drawn on a centred verse (the textarea's own are hidden then). -->
      <div v-if="drawn" class="editor-canvas__drawn" aria-hidden="true">
        <i v-for="(b, k) in drawnSel" :key="k" class="editor-canvas__dsel" :style="{ left: `${b.x}px`, top: `${b.y}px`, width: `${b.w}px`, height: `${b.h}px` }" />
        <i v-if="drawnCaret" class="editor-canvas__dcaret" :style="{ left: `${drawnCaret.x}px`, top: `${drawnCaret.y}px`, height: `${drawnCaret.h}px` }" />
      </div>
      <textarea
        ref="area"
        class="editor-canvas__area"
        :class="{ 'is-drawn': drawn }"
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
        @mousedown="onAreaDown"
      />
    </div>
    <footer class="editor-canvas__count">
      <span>{{ nf.format(words) }} {{ unitFor(words, 'word', locale) }}&nbsp;&nbsp;·&nbsp;&nbsp;{{ nf.format(paragraphs) }} {{ unitFor(paragraphs, 'paragraph', locale) }}</span>
      <slot name="tools" />
    </footer>
  </article>
</template>
