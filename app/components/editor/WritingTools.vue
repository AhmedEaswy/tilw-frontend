<script setup lang="ts">
/**
 * "Writing tools" side panel (6:19): session monitor with reading time, rehearse / recording actions,
 * then search in text, delivery marks, undo · redo, and download.
 */
const props = defineProps<{
  scriptId: string
  minutes: number
  canUndo: boolean
  canRedo: boolean
  matchCount: number
  activeMatch: number
  /** Marks in the script, shown on the item. */
  marksCount: number
  /** Words are selected, so the marks toolbar is already over them. */
  hasSelection: boolean
  /** Release 2 (R2-3): marks and undo are dimmed; search, download and History stay. */
  readOnly?: boolean
  /** The cost line under "Format for reading", or the waiting/working state (spec 005 US1). */
  formatState?: 'idle' | 'waiting' | 'working'
  formatHint?: string
  /** Feature 012: what a credit covers, shown as a tooltip on the cost line (empty: no tooltip). */
  formatRule?: string
}>()
const query = defineModel<string>('query', { required: true })
const emit = defineEmits<{ marks: []; undo: []; redo: []; download: []; next: []; prev: []; history: []; format: [] }>()

const { t, locale } = useI18n()
const searchOpen = ref(false)
const input = ref<HTMLInputElement>()
async function toggleSearch() {
  searchOpen.value = !searchOpen.value
  if (searchOpen.value) {
    await nextTick()
    input.value?.focus()
  } else {
    query.value = ''
  }
}
function onSearchKey(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    e.preventDefault()
    if (e.shiftKey) emit('prev')
    else emit('next')
  } else if (e.key === 'Escape') {
    toggleSearch()
  }
}
defineExpose({ openSearch: () => !searchOpen.value && toggleSearch() })
</script>

<template>
  <aside class="writing-tools" :aria-label="t('editor.tools')">
    <section class="writing-tools__session">
      <h2>{{ t('editor.session') }}</h2>
      <p class="writing-tools__dur"><UiGlyph name="clock" :size="20" />{{ minutes ? t('editor.about', { n: minutes, unit: unitFor(minutes, 'minute', locale) }) : t('editor.noText') }}</p>
    </section>
    <div class="ui-actions ui-actions--stack writing-tools__acts">
      <UiButton block :to="`/app/scripts/${props.scriptId}/rehearse`">{{ t('library.rehearse') }}</UiButton>
      <UiButton block tone="secondary" :to="`/app/scripts/${props.scriptId}/record`">{{ t('library.setupRecording') }}</UiButton>
    </div>
    <hr class="writing-tools__rule">
    <h3 class="writing-tools__h3">{{ t('editor.tools') }}</h3>
    <ul class="writing-tools__list">
      <!-- Feature 005 (A1): AI tools first. -->
      <li class="writing-tools__ai">
        <!-- The AI button: the stage-cue colour, the AI mark from the logo, and a light sweep now and then. -->
        <button type="button" class="writing-tools__ai-btn" :class="{ 'is-working': formatState === 'working' }" aria-describedby="format-hint" data-testid="tools-format" @click="emit('format')">
          <AiMark :size="20" animate />{{ t('ai.tools.format') }}
        </button>
        <p id="format-hint" class="writing-tools__hint" :class="{ 'is-live': formatState && formatState !== 'idle' }">
          <template v-if="formatState === 'working'">{{ t('ai.tools.formatting') }}</template>
          <template v-else-if="formatState === 'waiting'">{{ t('ai.tools.waiting') }}</template>
          <!-- The cost line explains itself: how many words a credit covers (hover, focus or tap). -->
          <UiTooltip v-else-if="formatRule" v-slot="{ describedby }" :text="formatRule">
            <span class="writing-tools__cost" tabindex="0" :aria-describedby="describedby" data-testid="format-cost-line">{{ formatHint }}<svg class="writing-tools__info" width="14" height="14" viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="6.5" fill="none" stroke="currentColor" stroke-width="1.4" /><path d="M8 7.2v4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" /><circle cx="8" cy="4.9" r="0.95" fill="currentColor" /></svg></span>
          </UiTooltip>
          <template v-else>{{ formatHint }}</template>
        </p>
      </li>
      <li class="writing-tools__sep" aria-hidden="true" />
      <li>
        <button type="button" :aria-expanded="searchOpen" @click="toggleSearch"><UiGlyph name="search" :size="18" />{{ t('editor.search') }}</button>
        <div v-if="searchOpen" class="writing-tools__find">
          <input ref="input" v-model="query" type="search" :dir="query ? 'auto' : undefined" :aria-label="t('editor.search')" :placeholder="t('editor.searchPlaceholder')" @keydown="onSearchKey">
          <span class="writing-tools__n" :class="{ 'is-none': query.trim() && !matchCount }" aria-live="polite"><LogoMotion v-if="query.trim() && !matchCount" motion="blink" :width="18" :every="6" />{{ query.trim() ? (matchCount ? `${activeMatch + 1}/${matchCount}` : t('editor.noMatches')) : '' }}</span>
          <button type="button" class="writing-tools__mini" :disabled="!matchCount" :aria-label="t('editor.prevMatch')" @click="emit('prev')"><UiGlyph name="up" :size="16" /></button>
          <button type="button" class="writing-tools__mini" :disabled="!matchCount" :aria-label="t('editor.nextMatch')" @click="emit('next')"><UiGlyph name="down" :size="16" /></button>
        </div>
      </li>
      <li>
        <button type="button" aria-describedby="marks-hint" :disabled="readOnly" @click="emit('marks')">
          <UiGlyph name="edit" :size="18" />{{ marksCount ? t('editor.marks.titleCount', { n: marksCount }) : t('editor.marks.title') }}
        </button>
        <p id="marks-hint" class="writing-tools__hint">{{ hasSelection ? t('editor.marks.hintSelected') : t('editor.marks.hint') }}</p>
      </li>
      <li class="writing-tools__pair" :class="{ 'is-dim': readOnly }">
        <UiGlyph name="rewind" :size="18" />
        <button type="button" class="writing-tools__inline" :disabled="!canUndo || readOnly" @click="emit('undo')">{{ t('editor.undo') }}</button>
        <span aria-hidden="true">·</span>
        <button type="button" class="writing-tools__inline" :disabled="!canRedo || readOnly" @click="emit('redo')">{{ t('editor.redo') }}</button>
      </li>
      <li><button type="button" class="writing-tools__history" @click="emit('history')"><UiGlyph name="clock" :size="18" />{{ t('history.open') }}</button></li>
      <li><button type="button" @click="emit('download')"><UiGlyph name="download" :size="18" />{{ t('editor.download') }}</button></li>
    </ul>
  </aside>
</template>
