import { computed, ref, watch } from 'vue'
import type { Page, ScriptPage, ScriptSummary } from '~/services/types'
import { fromArray, paginate } from '~/services/paging'
import { qk } from '~/services/query/keys'
import { usePagedQuery } from '~/composables/usePagedQuery'
import { useScriptRanking } from '~/composables/useScriptRanking'
import { SCRIPTS_PAGE_SIZE, useScriptsStore, type ScriptFilter } from '~/stores/scripts'
import { foldForSearch } from '~/utils/text'

/** The library's meta from its first page; the "takes" order also keeps the whole ranked order there. */
type LibraryMeta = ScriptPage['meta'] & { ranked?: ScriptSummary[] }
/** One library page. `scope` names which scripts it lists (filter + search), whatever their order. */
export type LibraryPage = Page<ScriptSummary> & { meta?: LibraryMeta; scope: string }

/** Search box → `store.query`: the library's one debounce point. */
export const SEARCH_DEBOUNCE_MS = 200

/** Which scripts a list holds; a new sort only reorders them. */
const scopeOf = (filter: ScriptFilter, q: string) => `${filter}\u0000${q}`

/** Offline: the scripts already seen whose title matches the search (the filter applies after, like every row). */
export function offlineRows(seen: readonly ScriptSummary[], q: string): ScriptSummary[] {
  const f = foldForSearch(q)
  return seen.filter(s => !f || foldForSearch(s.title).includes(f))
}

/** A row still belongs to the filter after an optimistic pin, archive or restore. */
function inFilter(s: ScriptSummary, filter: ScriptFilter) {
  if (filter === 'archived') return !!s.archivedAt
  if (s.archivedAt) return false
  return filter === 'pinned' ? s.pinned : true
}

/**
 * The script library's paged list (US3, T040): filter, sort and search run on the service (the recordings order is
 * ranked here, see useScriptRanking), "Load more" fetches the next page. Rows are read through the scripts store's
 * cache, so an optimistic change or a save from the editor shows at once. When a new filter or search can't load and
 * scripts were already seen, the list falls back to those (matched by title) instead of an error.
 */
export function useScriptLibrary() {
  const store = useScriptsStore()
  const ranking = useScriptRanking()

  const params = computed(() => ({ filter: store.filter, sort: store.sort, reversed: store.reversed, q: store.query }))

  const list = usePagedQuery<LibraryPage>({
    key: () => qk.scripts.page(params.value),
    fetch: async (cursor): Promise<LibraryPage> => {
      const { filter, sort, reversed, q } = params.value
      const scope = scopeOf(filter, q)
      if (sort === 'takes') {
        if (cursor) return { ...(await fromArray(() => list.first.value?.meta?.ranked ?? [], SCRIPTS_PAGE_SIZE)(cursor)), scope }
        const r = await ranking.rank({ filter, q, ascending: store.ascending })
        const page = paginate(r.rows, null, SCRIPTS_PAGE_SIZE)
        return {
          ...page,
          meta: { nextCursor: page.nextCursor, hasMore: !!page.nextCursor, libraryCount: r.libraryCount, lastOpened: r.lastOpened, ranked: r.rows },
          scope,
        }
      }
      const page = await useServices().scripts.page({
        limit: SCRIPTS_PAGE_SIZE, filter, sort, q, cursor,
        ...(reversed ? { dir: store.ascending ? 'asc' as const : 'desc' as const } : {}),
      })
      return { ...page, scope }
    },
  })

  // Pages that land go into the store's cache once (an older page never overwrites a newer optimistic change); the
  // first page also carries the "آخر نص فتحته" card's script, which may not be on it.
  const seen = new WeakSet<object>()
  watch(list.pages, (pages) => {
    for (const p of pages) {
      if (seen.has(p)) continue
      seen.add(p)
      store.remember(p.items)
      if (p.meta?.lastOpened) store.remember([p.meta.lastOpened])
    }
    if (pages.length) store.opened = true
  }, { immediate: true })

  // A new filter, sort or search starts its list again: scripts made earlier take their place in it.
  watch(params, () => (store.fresh = []))

  /** A new filter or search is fetching (the rows on screen belong to the old one); a new sort keeps them usable. */
  const reloading = computed(() =>
    list.loading.value && !list.fetchingMore.value && list.first.value?.scope !== scopeOf(store.filter, store.query))
  /** A new filter or search failed but scripts were seen before: show those. */
  const offline = computed(() => !list.loaded.value && !!list.error.value && store.opened)

  const libraryCount = computed(() => list.first.value?.meta?.libraryCount ?? null)
  const hasAny = computed(() => (libraryCount.value ?? 0) > 0 || store.items.length > 0)
  const status = computed<'loading' | 'error' | 'ready'>(() => {
    if (offline.value) return store.items.length ? 'ready' : 'error'
    if (list.loaded.value) return 'ready'
    return list.error.value ? 'error' : 'loading'
  })

  /** The loaded rows (scripts made here first), through the cache, still matching the filter. */
  const visible = computed(() => {
    const byId = new Map(store.items.map(s => [s.id, s]))
    const ids = offline.value
      ? offlineRows(store.items, store.query).map(s => s.id)
      : [...(store.filter === 'all' ? store.fresh : []), ...list.items.value.map(s => s.id)]
    const out: ScriptSummary[] = []
    const taken = new Set<string>()
    for (const id of ids) {
      const s = byId.get(id)
      if (!s || taken.has(id) || !inFilter(s, store.filter)) continue
      taken.add(id)
      out.push(s)
    }
    return out
  })

  /** The footer's state for UiListState: "Load more" and its error; nothing more while offline. */
  const footer = computed(() => ({
    loading: list.fetchingMore.value,
    loaded: true,
    error: list.moreError.value,
    empty: false,
    done: offline.value || list.done.value,
    paged: true,
    count: visible.value.length,
  }))

  /** The search box's text: the store's search follows it after a pause. */
  const search = ref(store.query)
  let timer: ReturnType<typeof setTimeout> | undefined
  watch(search, (q) => {
    clearTimeout(timer)
    timer = setTimeout(() => (store.query = q), SEARCH_DEBOUNCE_MS)
  })

  return {
    status, error: list.error, hasAny, libraryCount, visible, reloading, offline, footer, search,
    fetchingMore: list.fetchingMore, more: list.more, reload: list.reload,
  }
}
