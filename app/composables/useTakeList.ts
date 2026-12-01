import { computed, ref, toValue, watch, type MaybeRefOrGetter } from 'vue'
import type { TakeMeta } from '~/services/takes'
import type { RemoteTake } from '~/services/types'
import { paginate } from '~/services/paging'
import { qk } from '~/services/query/keys'
import { usePagedQuery } from '~/composables/usePagedQuery'
import { TAKES_PAGE_SIZE, useTakesStore, type TakeFilter, type TakeSort } from '~/stores/takes'

/** The oldest record time among the records read through the pages so far (null before the first page). */
export function oldestRecord(records: readonly Pick<RemoteTake, 'recordedAt'>[]): string | null {
  let edge: string | null = null
  for (const r of records) if (!edge || r.recordedAt < edge) edge = r.recordedAt
  return edge
}

/**
 * The takes the list can place now. While more record pages wait, a take older than the oldest record read so far
 * (the edge) may still have a Drive-only record to come before it, so it is held back until the next page is read.
 */
export function placeable<T extends Pick<TakeMeta, 'createdAt'>>(takes: readonly T[], edge: string | null, waiting: boolean): readonly T[] {
  return waiting && edge ? takes.filter(x => x.createdAt >= edge) : takes
}

export interface TakeView {
  filter: TakeFilter
  query: string
  sort: TakeSort
  ascending: boolean
}

/**
 * The recordings list's tab, search and sort (pure): "All" leaves archived takes out, "Pinned" is the pinned ones not
 * archived, "Archived" the archived ones. Search matches the script title and the take's label. Pinned takes come
 * first, then the sort: newest (recent), script title (A to Z), or length (longest); `ascending` turns it around.
 * The list groups takes by script after this, so each group's card is its first take in this order.
 */
export function viewTakes<T extends Pick<TakeMeta, 'scriptTitle' | 'label' | 'pinned' | 'archivedAt' | 'createdAt' | 'durationMs'>>(
  takes: readonly T[],
  v: TakeView,
): T[] {
  const q = v.query.trim().toLocaleLowerCase()
  const shown = takes.filter((x) => {
    if (v.filter === 'archived' ? !x.archivedAt : x.archivedAt) return false
    if (v.filter === 'pinned' && !x.pinned) return false
    return !q || `${x.scriptTitle} ${x.label ?? ''}`.toLocaleLowerCase().includes(q)
  })
  const dir = v.ascending ? 1 : -1
  const by = (a: T, b: T) => {
    if (v.sort === 'title') return a.scriptTitle.localeCompare(b.scriptTitle, 'ar') || b.createdAt.localeCompare(a.createdAt)
    if (v.sort === 'length') return a.durationMs - b.durationMs
    return a.createdAt.localeCompare(b.createdAt)
  }
  return shown.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || dir * by(a, b))
}

/**
 * The recordings list's rows and its "Load more" (US7, R2-7): this device's takes (local-first, from the takes store)
 * merged with the service's records, which arrive a page at a time through `usePagedQuery` (key `qk.takes.page`).
 * The list shows a page of takes at a time; every script's list also waits for the record pages (see `placeable`).
 * A script's tab (`scriptId`) gets all of its records with the script's details, so it pages on this device only.
 *
 * One source of truth for paging: the record cursor lives in the query, the shown count here, the rows in the store.
 */
export function useTakeList(scriptId: MaybeRefOrGetter<string | undefined>) {
  const takes = useTakesStore()
  const all = computed(() => {
    const id = toValue(scriptId)
    return id ? takes.all.filter(x => x.scriptId === id) : takes.all
  })

  // The service's records, newest first. Each page is remembered in the store, so every screen sees the records.
  const records = usePagedQuery({
    key: qk.takes.page({ limit: TAKES_PAGE_SIZE }),
    fetch: cursor => takes.remotePage(cursor),
  })
  /** Every script's list while record pages are still to come. */
  const waiting = computed(() => !toValue(scriptId) && records.loaded.value && !records.done.value)
  const placed = computed(() => placeable(all.value, oldestRecord(records.items.value), waiting.value))
  /** The tab, search and sort the list's toolbar sets (kept in the takes store). */
  const ready = computed(() => viewTakes(placed.value, { filter: takes.filter, query: takes.query, sort: takes.sort, ascending: takes.ascending }))

  const limit = ref(TAKES_PAGE_SIZE)
  // A new script, tab, search or sort starts from the first page again.
  watch(() => [toValue(scriptId), takes.filter, takes.query, takes.sort, takes.reversed], () => (limit.value = TAKES_PAGE_SIZE))
  const page = computed(() => paginate(ready.value, null, limit.value))
  const shown = computed(() => page.value.items)
  /** "Load more" shows only while there is more to show. */
  const hasMore = computed(() => page.value.nextCursor !== null || waiting.value)

  const loadingMore = ref(false)
  const moreFailed = ref(false)
  async function more() {
    moreFailed.value = false
    limit.value += TAKES_PAGE_SIZE
    if (ready.value.length >= limit.value || !waiting.value) return
    loadingMore.value = true
    try {
      await records.more()
    } finally {
      loadingMore.value = false
    }
    moreFailed.value = !!records.error.value
  }

  /** The footer's state for `<UiListState>` (the list itself has loaded and has takes when it shows). */
  const footer = computed(() => ({
    loading: loadingMore.value,
    loaded: true,
    error: null,
    empty: false,
    paged: true,
    done: !hasMore.value,
    count: shown.value.length,
  }))

  return { all, shown, hasMore, more, loadingMore, moreFailed, footer }
}
