<script setup lang="ts">
/**
 * The recordings list (US7, T080): 6:74 desktop, 6:103 phone, first visit 6:77. Used by the Recordings page (every
 * script) and by a script's Recordings tab (`scriptId`: only that script's takes, with the script as the title).
 * Desktop groups takes by script — a card for the newest take with older takes listed under it.
 * Phone shows the newest take as a feature card, then every take in one list (6:103).
 * A banner warns when browser storage is running low (G8).
 * Release 2 (R2-7 `262:1018`): each take shows where it is (Storage status), device takes offer "نسخ إلى Drive"
 * when sync is on, takes backed up from another device show as "In Drive only", and a line names the storage mode.
 *
 * Composition only: the rows and "Load more" come from useTakeList, the states from RecordingsSkeleton /
 * RecordingsEmpty / RecordingsList, and the footer from UiListState.
 */
import type { TakeFilter, TakeSort } from '~/stores/takes'

const props = defineProps<{ scriptId?: string; title?: string; titlePending?: boolean }>()
const { t } = useI18n()
const takes = useTakesStore()
const list = useTakeList(() => props.scriptId)
const phone = useMediaQuery('(max-width: 760px)')

const storage = useStorageStore()
const failed = ref(false)
// SC-005: Drive-only takes from other devices appear as soon as the list opens (useTakeList reads the first page).
onMounted(() => takes.load().catch(() => (failed.value = true)))

// ---------- toolbar: search, tabs (all / pinned / archived) and sort, as on the scripts page ----------
const filters = computed<{ value: TakeFilter; label: string }[]>(() => [
  { value: 'all', label: t('library.filter.all') },
  { value: 'pinned', label: t('library.filter.pinned') },
  { value: 'archived', label: t('library.filter.archived') },
])
const sortOptions = computed<{ value: TakeSort; label: string }[]>(() =>
  (['recent', 'title', 'length'] as const).map(value => ({ value, label: t(`recordings.sort.${value}`) })))
/** Search typing settles for a moment before the list follows it. */
const search = ref(takes.query)
watchDebounced(search, v => (takes.query = v), { debounce: 200 })
// Nothing matches the search or the filter: the list as a prompter with nothing to read, and the way back.
const empty = useEmptyFilter('recordings', () => takes.query, () => takes.filter)
function leaveEmpty() {
  if (empty.value.action === 'clear') search.value = ''
  else takes.filter = empty.value.action === 'archive' ? 'archived' : 'all'
}
const leaveLabel = computed(() => ({ clear: t('ui.search.clear'), all: t('empty.recordings.showAll'), archive: t('empty.showArchive') })[empty.value.action])

/** There are takes to search and sort (or the read failed): the same states that show the list. */
const hasList = computed(() => (takes.loaded ? list.all.value.length > 0 : failed.value))

const modeLine = computed(() => {
  if (!storage.status) return null
  if (!storage.linked) return t('uploads.modeLine.none')
  return t(`uploads.modeLine.${storage.syncMode}`)
})
</script>

<template>
  <div class="rec-list">
    <header class="rec-list__head">
      <h1 v-if="titlePending && !title" class="rec-list__title-skel" aria-hidden="true"><UiSkeleton h="40px" w="min(320px, 70%)" r="8px" /></h1>
      <h1 v-else dir="auto">{{ title ?? (phone ? t('nav.recordings') : t('recordings.title')) }}</h1>
      <UiButton class="rec-list__create" tone="cue" :to="scriptId ? `/app/scripts/${scriptId}/record` : '/app/record'" data-testid="recordings-create">{{ t('recordings.create') }}</UiButton>
      <div class="rec-list__intro">
        <p>{{ phone ? t('recordings.onDevice') : t('recordings.lede') }}</p>
        <p v-if="modeLine" class="rec-list__mode">{{ modeLine }} <NuxtLink to="/app/settings/storage">{{ storage.linked ? t('uploads.change') : t('storage.link') }}</NuxtLink></p>
        <p v-else-if="storage.loading" class="rec-list__mode" aria-hidden="true"><UiSkeleton h="15px" w="min(300px, 80%)" r="4px" /></p>
      </div>
      <ListToolbar
        v-if="hasList"
        v-model:filter="takes.filter"
        v-model:reversed="takes.reversed"
        v-model:search="search"
        class="rec-list__tools"
        :sort="takes.sort"
        :filters="filters"
        :sort-options="sortOptions"
        :ascending="takes.ascending"
        :placeholder="t('recordings.search')"
        :filter-label="t('library.filterLabel')"
        @update:sort="takes.setSort"
      />
    </header>

    <UiBanner v-if="takes.lowStorage" tone="warning" class="rec-list__banner">{{ t('recordings.lowStorage') }}</UiBanner>
    <UiBanner v-if="failed" tone="error" class="rec-list__banner">{{ t('recordings.loadFailed') }}</UiBanner>

    <RecordingsSkeleton v-if="!takes.loaded && !failed" :script-id="scriptId" />
    <RecordingsEmpty v-else-if="takes.loaded && !list.all.value.length" :script-id="scriptId" />
    <template v-else>
      <RecordingsList v-if="list.shown.value.length" :takes="list.shown.value" :script-id="scriptId" />
      <UiEmptyPrompter v-else class="rec-list__none" :motion="empty.motion" :before="empty.before" :line="empty.line" :after="empty.after">
        <UiButton v-if="empty.action === 'archive'" size="sm" :to="scriptId ? `/app/scripts/${scriptId}/record` : '/app/record'">{{ t('recordings.create') }}</UiButton>
        <UiButton tone="ghost" size="sm" @click="leaveEmpty">{{ leaveLabel }}</UiButton>
      </UiEmptyPrompter>
    </template>

    <template v-if="takes.loaded && list.shown.value.length">
      <UiBanner v-if="list.moreFailed.value" tone="error" class="rec-list__banner" data-testid="recordings-more-error">{{ t('recordings.loadFailed') }}</UiBanner>
      <UiListState v-bind="list.footer.value" @more="list.more">
        <template #more="{ more, loading }">
          <div class="rec-list__more-row">
            <UiButton tone="secondary" :loading="loading" data-testid="recordings-load-more" @click="more()">{{ t('library.loadMore') }}</UiButton>
          </div>
        </template>
      </UiListState>
    </template>
  </div>
</template>
