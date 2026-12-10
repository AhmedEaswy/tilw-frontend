<script setup lang="ts">
/**
 * "Choose a text" dialog: the library's search and tabs (all / pinned / archived) over the person's scripts, paged
 * with "Load more". Picking a row emits `pick`; the dialog keeps its own filter and search (the library's stay as
 * they are). Styles: features/app/scripts/script-picker.css (`.script-pick`).
 */
import type { ScriptListFilter, ScriptSummary } from '~/services/types'

const open = defineModel<boolean>('open', { required: true })
const props = defineProps<{ title: string; currentId?: string }>()
const emit = defineEmits<{ pick: [script: ScriptSummary] }>()
const { t } = useI18n()
const errorText = useErrorText()

const PAGE = 20
const filter = ref<ScriptListFilter>('all')
const q = ref('')
const rows = ref<ScriptSummary[]>([])
const cursor = ref<string | null>(null)
const loading = ref(false)
const error = ref('')
let ask = 0

const filters = computed<{ value: ScriptListFilter; label: string }[]>(() => [
  { value: 'all', label: t('library.filter.all') },
  { value: 'pinned', label: t('library.filter.pinned') },
  { value: 'archived', label: t('library.filter.archived') },
])

async function load(more = false) {
  const n = ++ask
  loading.value = true
  error.value = ''
  try {
    const page = await useServices().scripts.page({
      limit: PAGE,
      filter: filter.value,
      sort: 'opened',
      q: q.value.trim() || undefined,
      cursor: more ? cursor.value : null,
    })
    if (n !== ask) return
    rows.value = more ? [...rows.value, ...page.items] : page.items
    cursor.value = page.nextCursor
  } catch (e) {
    if (n === ask) error.value = errorText(e)
  } finally {
    if (n === ask) loading.value = false
  }
}

watch(open, (v) => {
  if (!v) return
  filter.value = 'all'
  q.value = ''
  void load()
})
watch([filter, q], () => open.value && load())

const noneText = computed(() => {
  if (q.value.trim()) return t('library.noResults', { q: q.value.trim() })
  if (filter.value === 'pinned') return t('library.noPinned')
  if (filter.value === 'archived') return t('library.noArchived')
  return t('library.emptyTitle')
})

function pick(s: ScriptSummary) {
  open.value = false
  if (s.id !== props.currentId) emit('pick', s)
}
</script>

<template>
  <UiDialog v-model:open="open" class="script-pick" :title="title">
    <div class="script-pick__tools">
      <UiSearchField v-model="q" :placeholder="t('library.search')" :debounce="250" autofocus />
      <UiPills v-model="filter" :options="filters" :label="t('library.filterLabel')" />
    </div>

    <UiBanner v-if="error" tone="error">{{ error }}</UiBanner>
    <ul v-else-if="rows.length" class="script-pick__list" :aria-busy="loading">
      <li v-for="s in rows" :key="s.id">
        <button type="button" class="script-pick__row" :aria-current="s.id === currentId ? 'true' : undefined" @click="pick(s)">
          <UiGlyph class="script-pick__icon" name="file" :size="20" />
          <span class="script-pick__text">
            <b dir="auto">{{ s.title }}</b>
            <small v-if="s.excerpt" dir="auto">{{ s.excerpt }}</small>
          </span>
          <UiGlyph v-if="s.pinned" class="script-pick__pin" name="pin" :size="16" />
          <span v-if="s.id === currentId" class="script-pick__now">{{ t('studio.currentText') }}</span>
        </button>
      </li>
    </ul>
    <div v-else-if="loading" class="script-pick__list" aria-hidden="true">
      <UiSkeleton v-for="i in 4" :key="i" h="58px" r="12px" />
    </div>
    <p v-else class="script-pick__none">{{ noneText }}</p>

    <div v-if="cursor && rows.length && !error" class="script-pick__more">
      <UiButton tone="secondary" size="sm" :loading="loading" @click="load(true)">{{ t('library.loadMore') }}</UiButton>
    </div>
  </UiDialog>
</template>
