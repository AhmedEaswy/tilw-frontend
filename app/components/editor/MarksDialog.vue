<script setup lang="ts">
/**
 * Delivery marks — "علامات الإلقاء" (6:19 tool). No Figma frame for the panel itself (G7). Marks are added
 * from the toolbar over the selected words (MarksToolbar); this dialog lists the ones in the script, with
 * jump-to and remove.
 */
import type { DeliveryMark } from '~/services/types'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ body: string; marks: DeliveryMark[] }>()
const emit = defineEmits<{
  remove: [id: string]
  jump: [m: DeliveryMark]
}>()
const { t } = useI18n()

const SWATCH: Record<DeliveryMark['type'], { cls: string; glyph: string }> = {
  emphasis: { cls: 'marks-dialog__sw--emph', glyph: '' },
  pause: { cls: 'marks-dialog__sw--pz', glyph: '/' },
  note: { cls: 'marks-dialog__sw--note', glyph: '' },
  bold: { cls: 'marks-dialog__sw--bold', glyph: 'B' },
  list: { cls: 'marks-dialog__sw--list', glyph: '•' },
  quote: { cls: 'marks-dialog__sw--quote', glyph: '' },
  poem: { cls: 'marks-dialog__sw--poem', glyph: '' },
}

const listed = computed(() =>
  [...props.marks].sort((a, b) => a.start - b.start).map(m => ({
    m,
    sw: SWATCH[m.type] ?? SWATCH.emphasis,
    // A list names its style (bulleted or numbered).
    label: m.type === 'list' ? t(`editor.marks.blocks.${m.listStyle === 'ol' ? 'numbered' : 'bulleted'}`) : t(`editor.marks.${m.type}`),
    text:
      m.type === 'pause'
        ? t('editor.marks.pauseChip', { s: m.pauseSec ?? 1 })
        : `«${props.body.slice(m.start, m.end).replace(/\s+/g, ' ').slice(0, 40)}»${m.type === 'note' && m.note ? ` — ${m.note}` : ''}`,
  })),
)
</script>

<template>
  <UiDialog v-model:open="open" class="marks-dialog" :title="t('editor.marks.title')">
    <!-- No marks yet: what a mark looks like, and back to the text to add one. -->
    <UiEmptyState v-if="!marks.length" class="marks-dialog__empty" compact motion="blink" :title="t('empty.marks.title')" :text="t('editor.marks.noSelection')">
      <template #demo>
        <p class="marks-dialog__demo">{{ t('empty.marks.demoBefore') }} <mark>{{ t('empty.marks.demoWords') }}</mark> <span class="marks-dialog__demo-chip">{{ t('empty.marks.demoChip') }}</span></p>
      </template>
      <UiButton size="sm" @click="open = false">{{ t('empty.marks.back') }}</UiButton>
    </UiEmptyState>
    <h3 v-else class="marks-dialog__h3">{{ t('editor.marks.inScript', { n: marks.length }) }}</h3>
    <ul v-if="marks.length" class="marks-dialog__list">
      <li v-for="row in listed" :key="row.m.id">
        <button type="button" class="marks-dialog__jump" @click="emit('jump', row.m)">
          <span class="marks-dialog__sw" :class="row.sw.cls" aria-hidden="true">{{ row.sw.glyph }}</span>
          <span class="marks-dialog__kind">{{ row.label }}</span>
          <span class="marks-dialog__val" dir="auto">{{ row.text }}</span>
        </button>
        <button type="button" class="marks-dialog__rm" :aria-label="t('editor.marks.remove', { mark: row.label })" @click="emit('remove', row.m.id)">
          <UiGlyph name="close" :size="16" />
        </button>
      </li>
    </ul>

    <!-- empty: the state carries its own way back -->
    <template v-if="marks.length" #actions>
      <UiButton @click="open = false">{{ t('library.done') }}</UiButton>
    </template>
  </UiDialog>
</template>
