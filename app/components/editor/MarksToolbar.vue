<script setup lang="ts">
/**
 * Delivery marks toolbar (G7): floats over the words selected in the script, so a mark is one click from the
 * text it belongs to. Emphasis and note apply to the selection; a pause goes right after it, from three
 * presets. A mark already on the selection shows as pressed, and pressing it again takes it off.
 */
import type { DeliveryMark } from '~/services/types'

type MarkInput = Omit<DeliveryMark, 'id'>

const props = defineProps<{
  selection: { start: number; end: number }
  marks: DeliveryMark[]
  /** Where the toolbar sits, in px inside the sheet: x is its centre, y the top of the first selected line. */
  at: { x: number; y: number }
  /** Width of the sheet, so the toolbar stays inside it. */
  limit: number
}>()
const emit = defineEmits<{ add: [m: MarkInput]; remove: [id: string]; close: []; focusIn: [inside: boolean] }>()
const { t } = useI18n()

const root = ref<HTMLElement>()
const open = ref<'' | 'pause' | 'note'>('')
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

const left = computed(() => `${Math.round(Math.min(Math.max(props.at.x, 170), Math.max(170, props.limit - 170)))}px`)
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
      <button type="button" class="marks-toolbar__btn" :aria-pressed="!!noteMark" :aria-expanded="open === 'note'" @click="openNote">
        <span class="marks-toolbar__sw marks-toolbar__sw--note" aria-hidden="true" />{{ t('editor.marks.noteLabel') }}
      </button>
      <button type="button" class="marks-toolbar__btn" :aria-pressed="!!pauseMark" :aria-expanded="open === 'pause'" aria-haspopup="menu" @click="open = open === 'pause' ? '' : 'pause'">
        <span class="marks-toolbar__sw marks-toolbar__sw--pz" aria-hidden="true">/</span>{{ t('editor.marks.addPause') }}
      </button>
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
