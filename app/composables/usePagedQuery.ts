import { keepPreviousData, useInfiniteQuery, type InfiniteData, type QueryKey } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { Page } from '~/services/types'
import { getQueryClient } from '~/services/query/client'

export interface PagedQueryOptions<P extends Page<unknown>> {
  /** Cache key from `qk` (services/query/keys.ts), including the filters: a new key starts again at the first page. */
  key: MaybeRefOrGetter<QueryKey>
  /** One page. `cursor` is null for the first; `signal` aborts when the answer is no longer wanted. */
  fetch: (cursor: string | null, signal: AbortSignal) => Promise<P>
  /** Hold the query until true (e.g. until an id is known). Default true. */
  enabled?: MaybeRefOrGetter<boolean>
}

/**
 * The standard paged list ("Load more", cursor pages). Every list in the app uses this, with `<AdminListState>` /
 * `<UiListState>` under it:
 *
 *   const filters = useListQuery(['q', 'plan'] as const)
 *   const list = usePagedQuery({
 *     key: () => qk.admin.users({ ...filters }),
 *     fetch: cursor => services.admin.users({ ...filters }, cursor),
 *   })
 *   // template: v-for="u in list.items.value" … <AdminListState v-bind="list.state.value" @retry="list.reload" @more="list.more" />
 *
 * Answers are cached by key (going back to a list shows it at once), an older request can never overwrite a newer
 * one, and while new filters load the previous rows stay on screen.
 */
export function usePagedQuery<P extends Page<unknown>, T = P['items'][number]>(opts: PagedQueryOptions<P>) {
  const qc = getQueryClient()
  const query = useInfiniteQuery(
    {
      queryKey: computed(() => toValue(opts.key)),
      queryFn: ({ pageParam, signal }) => opts.fetch(pageParam, signal),
      initialPageParam: null as string | null,
      getNextPageParam: (last: P) => last.nextCursor ?? undefined,
      enabled: computed(() => toValue(opts.enabled ?? true)),
      placeholderData: keepPreviousData,
    },
    qc,
  )

  const pages = computed(() => query.data.value?.pages ?? [])
  const items = computed(() => pages.value.flatMap(p => p.items) as T[])
  /** The first page of the current key (lists that send totals with it, e.g. payments): never an older filter's. */
  const first = computed(() => pages.value[0])
  const loading = computed(() => query.isFetching.value)
  const loaded = computed(() => query.data.value !== undefined)
  const error = computed<unknown>(() => query.error.value)
  const done = computed(() => loaded.value && !query.hasNextPage.value)
  const isEmpty = computed(() => loaded.value && items.value.length === 0)
  /** A "Load more" is on its way (not a first page or a refresh). */
  const fetchingMore = computed(() => query.isFetchingNextPage.value)
  /** The last "Load more" failed (cleared while it is tried again); the rows already shown stay. */
  const moreError = computed<unknown>(() =>
    query.isFetchNextPageError.value && !query.isFetchingNextPage.value ? query.error.value : null,
  )

  /** Next page (no-op while loading or at the end). */
  function more() {
    if (done.value || loading.value) return Promise.resolve()
    return query.fetchNextPage().then(() => {})
  }

  /** Start again from the first page, keeping the current rows on screen until it arrives. */
  function reload() {
    const key = toValue(opts.key)
    qc.setQueryData<InfiniteData<P, string | null>>(key, d => (d ? { pages: d.pages.slice(0, 1), pageParams: d.pageParams.slice(0, 1) } : d))
    return query.refetch().then(() => {})
  }

  function edit(fn: (rows: T[]) => T[]) {
    qc.setQueryData<InfiniteData<P, string | null>>(toValue(opts.key), d =>
      d ? { ...d, pages: d.pages.map(p => ({ ...p, items: fn(p.items as T[]) })) } : d,
    )
  }
  /** Replace one row in place (after an action on it). */
  const replace = (match: (x: T) => boolean, next: T) => edit(rows => rows.map(x => (match(x) ? next : x)))
  /** Drop rows (after a delete). */
  const remove = (match: (x: T) => boolean) => edit(rows => rows.filter(x => !match(x)))

  /** Everything the list-state components need, as one object for `v-bind`. */
  const state = computed(() => ({
    loading: loading.value,
    loaded: loaded.value,
    error: error.value,
    empty: isEmpty.value,
    done: done.value,
    paged: true,
    count: items.value.length,
  }))

  return { items, pages, first, loading, loaded, error, done, isEmpty, fetchingMore, moreError, state, more, reload, replace, remove }
}

export type PagedQuery<T> = ReturnType<typeof usePagedQuery<Page<T>, T>>
