<script setup lang="ts">
/**
 * Delivery marks toolbar (G7): floats over the words selected in the script, so a mark is one click from the
 * text it belongs to. Emphasis and note apply to the selection; a pause goes right after it, from three
 * presets. A mark already on the selection shows as pressed, and pressing it again takes it off.
 */
import type { DeliveryMark } from '~/services/types'
import { blockOn, toggleBold as toggleBoldMark, type BlockChoice, type MarkChange } from '~/utils/marks'

type MarkInput = Omit<DeliveryMark, 'id'>

const props = defineProps<{
  selection: { start: number; end: number }
  marks: DeliveryMark[]
  /** Where the toolbar sits, in px inside the sheet: x is its centre, y the top of the first selected line. */
  at: { x: number; y: number }
  /** Width of the sheet, so the toolbar stays inside it. */
  limit: number
  /** Feature 012: the script text, so a block covers the whole lines the selection touches. */
  body: string
}>()
const emit = defineEmits<{ add: [m: MarkInput]; remove: [id: string]; change: [c: MarkChange]; block: [c: BlockChoice]; close: []; focusIn: [inside: boolean] }>()
const { t } = useI18n()

const root = ref<HTMLElement>()
const open = ref<'' | 'pause' | 'note' | 'block'>('')
const note = ref('')
const noteError = ref('')
const noteInput = ref<HTMLInputElement>()

const sel = computed(() => props.selection)
const overlaps = (m: DeliveryMark) => m.start < sel.value.end && m.end > sel.value.start
const emphasis = computed(() => props.marks.filter(m => m.type === 'emphasis' && overlaps(m)))
const noteMark = computed(() => props.marks.find(m => m.type === 'note' && overlaps(m)))
const pauseMark = computed(() => props.marks.find(m => m.type === 'pause' && m.start === sel.value.end))

const PRESETS = [
  { key: 'pauseShort', sec: 1 },
  { key: 'pauseMedium', sec: 2 },
  { key: 'pauseLong', sec: 4 },
] as const

// Feature 012: bold, and the Block menu (a block covers every whole line the selection touches).
const boldOn = computed(() => props.marks.some(m => m.type === 'bold' && overlaps(m)))
const block = computed(() => blockOn(props.marks, props.body, sel.value))
const BLOCKS = [
  { key: 'bulleted', choice: { type: 'list', listStyle: 'ul' } },
  { key: 'numbered', choice: { type: 'list', listStyle: 'ol' } },
  { key: 'quote', choice: { type: 'quote' } },
  { key: 'poem', choice: { type: 'poem' } },
] as const
const isChosen = (c: (typeof BLOCKS)[number]['choice']) => block.value?.type === c.type && (c.type !== 'list' || block.value.listStyle === c.listStyle)
function toggleBold() {
  open.value = ''
  emit('change', toggleBoldMark(props.marks, sel.value))
}
/** The editor applies it (a poem also turns each verse's spaces into its separator). */
function chooseBlock(c: BlockChoice) {
  open.value = ''
  emit('block', c)
}

// Elements dropdown: opens under its button, focus goes to the chosen (or first) item, arrows move, Escape closes.
const menuId = useId()
const elementsBtn = ref<HTMLButtonElement>()
const elementsMenu = ref<HTMLElement>()
const menuItems = () => [...(elementsMenu.value?.querySelectorAll<HTMLElement>('button') ?? [])]
async function toggleElements() {
  open.value = open.value === 'block' ? '' : 'block'
  if (open.value !== 'block') return
  await nextTick()
  const items = menuItems()
  ;(items.find(b => b.getAttribute('aria-checked') === 'true') ?? items[0])?.focus()
}
function onMenuKey(e: KeyboardEvent) {
  const items = menuItems()
  const at = items.indexOf(document.activeElement as HTMLElement)
  const go = (i: number) => items[(i + items.length) % items.length]?.focus()
  if (e.key === 'ArrowDown') go(at + 1)
  else if (e.key === 'ArrowUp') go(at - 1)
  else if (e.key === 'Home') go(0)
  else if (e.key === 'End') go(items.length - 1)
  else if (e.key === 'Escape' || e.key === 'Tab') {
    if (e.key === 'Escape') e.stopPropagation()
    open.value = ''
    elementsBtn.value?.focus()
    if (e.key === 'Escape') e.preventDefault()
    return
  } else return
  e.preventDefault()
}

function toggleEmphasis() {
  open.value = ''
  if (emphasis.value.length) emphasis.value.forEach(m => emit('remove', m.id))
  else emit('add', { type: 'emphasis', start: sel.value.start, end: sel.value.end })
}
function setPause(sec: number) {
  const same = pauseMark.value?.pauseSec === sec
  if (pauseMark.value) emit('remove', pauseMark.value.id)
  if (!same) emit('add', { type: 'pause', start: sel.value.end, end: sel.value.end, pauseSec: sec })
  open.value = ''
}
function clearPause() {
  if (pauseMark.value) emit('remove', pauseMark.value.id)
  open.value = ''
}
async function openNote() {
  if (open.value === 'note') {
    open.value = ''
    return
  }
  note.value = noteMark.value?.note ?? ''
  noteError.value = ''
  open.value = 'note'
  await nextTick()
  noteInput.value?.focus()
}
function saveNote() {
  const text = note.value.trim()
  if (!text) {
    noteError.value = t('editor.marks.noteRequired')
    return
  }
  if (noteMark.value) emit('remove', noteMark.value.id)
  emit('add', { type: 'note', start: sel.value.start, end: sel.value.end, note: text })
  open.value = ''
}
function clearNote() {
  if (noteMark.value) emit('remove', noteMark.value.id)
  open.value = ''
}

// A new selection starts from the bare toolbar.
watch(() => `${sel.value.start}:${sel.value.end}`, () => (open.value = ''))

function onKey(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  e.preventDefault()
  if (open.value) open.value = ''
  else emit('close')
}

/** Keep the text selected while a button is pressed (the note field is the one thing that takes focus). */
function keepSelection(e: MouseEvent) {
  if (!(e.target as HTMLElement).closest('input')) e.preventDefault()
}

const left = computed(() => `${Math.round(Math.min(Math.max(props.at.x, 230), Math.max(230, props.limit - 230)))}px`)
defineExpose({ el: root })
</script>

<template>
  <div
    ref="root"
    class="marks-toolbar"
    role="toolbar"
    :aria-label="t('editor.marks.title')"
    :style="{ left, top: `${at.y}px` }"
    @mousedown="keepSelection"
    @keydown="onKey"
    @focusin="emit('focusIn', true)"
    @focusout="(e: FocusEvent) => !root?.contains(e.relatedTarget as Node | null) && emit('focusIn', false)"
  >
    <div class="marks-toolbar__row">
      <button type="button" class="marks-toolbar__btn" :aria-pressed="emphasis.length > 0" @click="toggleEmphasis">
        <span class="marks-toolbar__sw marks-toolbar__sw--emph" aria-hidden="true" />{{ t('editor.marks.addEmphasis') }}
      </button>
      <button type="button" class="marks-toolbar__btn" :aria-pressed="boldOn" :aria-keyshortcuts="'Control+B Meta+B'" @click="toggleBold">
        <span class="marks-toolbar__sw marks-toolbar__sw--bold" aria-hidden="true">B</span>{{ t('editor.marks.addBold') }}
      </button>
      <button type="button" class="marks-toolbar__btn" :aria-pressed="!!noteMark" :aria-expanded="open === 'note'" @click="openNote">
        <span class="marks-toolbar__sw marks-toolbar__sw--note" aria-hidden="true" />{{ t('editor.marks.noteLabel') }}
      </button>
      <button type="button" class="marks-toolbar__btn" :aria-pressed="!!pauseMark" :aria-expanded="open === 'pause'" aria-haspopup="menu" @click="open = open === 'pause' ? '' : 'pause'">
        <span class="marks-toolbar__sw marks-toolbar__sw--pz" aria-hidden="true">/</span>{{ t('editor.marks.addPause') }}
      </button>
      <!-- Elements: a dropdown that floats under its button, so opening it never resizes the toolbar. -->
      <span class="marks-toolbar__drop">
        <button
          ref="elementsBtn"
          type="button"
          class="marks-toolbar__btn"
          :aria-pressed="!!block"
          :aria-expanded="open === 'block'"
          aria-haspopup="menu"
          :aria-controls="menuId"
          @click="toggleElements"
        >
          <ElementIcon name="elements" />
          {{ t('editor.marks.block') }}
          <UiGlyph name="chevron-down" :size="14" class="marks-toolbar__chev" :class="{ 'is-open': open === 'block' }" />
        </button>
        <ul v-if="open === 'block'" :id="menuId" ref="elementsMenu" class="marks-toolbar__pop" role="menu" :aria-label="t('editor.marks.block')" @keydown="onMenuKey">
          <li v-for="b in BLOCKS" :key="b.key" role="none">
            <button type="button" role="menuitemradio" :aria-checked="isChosen(b.choice)" @click="chooseBlock(b.choice)">
              <ElementIcon :name="b.key" />
              <span class="marks-toolbar__label">{{ t(`editor.marks.blocks.${b.key}`) }}</span>
              <UiGlyph v-if="isChosen(b.choice)" name="check" :size="14" class="marks-toolbar__tick" />
            </button>
          </li>
          <li v-if="block" role="none" class="marks-toolbar__sep">
            <button type="button" role="menuitem" class="marks-toolbar__off" @click="chooseBlock(null)">
              <ElementIcon name="remove" />
              <span class="marks-toolbar__label">{{ t('editor.marks.blocks.remove') }}</span>
            </button>
          </li>
        </ul>
      </span>
    </div>

    <ul v-if="open === 'pause'" class="marks-toolbar__menu" role="menu">
      <li v-for="p in PRESETS" :key="p.key" role="none">
        <button type="button" role="menuitemradio" :aria-checked="pauseMark?.pauseSec === p.sec" @click="setPause(p.sec)">
          {{ t(`editor.marks.${p.key}`, { s: p.sec }) }}
        </button>
      </li>
      <li v-if="pauseMark" role="none">
        <button type="button" role="menuitem" class="marks-toolbar__off" @click="clearPause">{{ t('editor.marks.removePause') }}</button>
      </li>
    </ul>

    <form v-else-if="open === 'note'" class="marks-toolbar__note" @submit.prevent="saveNote">
      <input
        ref="noteInput"
        v-model="note"
        dir="auto"
        maxlength="140"
        :aria-label="t('editor.marks.noteLabel')"
        :aria-invalid="!!noteError"
        :placeholder="t('editor.marks.notePlaceholder')"
      >
      <button type="submit" class="marks-toolbar__go">{{ t('editor.marks.saveNote') }}</button>
      <button v-if="noteMark" type="button" class="marks-toolbar__off" @click="clearNote">{{ t('editor.marks.removeNote') }}</button>
      <p v-if="noteError" class="marks-toolbar__err" role="alert">{{ noteError }}</p>
    </form>
  </div>
</template>
