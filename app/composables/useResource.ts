import { keepPreviousData, useQuery, type QueryKey } from '@tanstack/vue-query'
import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import { getQueryClient } from '~/services/query/client'

/**
 * One thing loaded from a port (a dashboard, a settings form, a usage table), cached by key. Replaces the
 * hand-written `data / error / loading / load()` blocks:
 *
 *   const usage = useResource({ key: () => qk.admin.aiUsage(period.value), load: () => services.admin.aiUsage(period.value) })
 *   // usage.data.value, usage.loading.value, usage.error.value, usage.reload()
 */
export function useResource<T>(opts: {
  key: MaybeRefOrGetter<QueryKey>
  load: (signal: AbortSignal) => Promise<T>
  enabled?: MaybeRefOrGetter<boolean>
  /** Keep showing the previous answer while a new key loads (default true). */
  keepPrevious?: boolean
  /** How long an answer counts as fresh (default: the client's 30 s). 0 = fetch again every time a screen mounts,
   *  like the hand-written loaders did (a cached answer still shows while it loads). */
  staleTime?: number
}) {
  const qc = getQueryClient()
  const query = useQuery(
    {
      queryKey: computed(() => toValue(opts.key)),
      queryFn: ({ signal }) => opts.load(signal),
      enabled: computed(() => toValue(opts.enabled ?? true)),
      placeholderData: opts.keepPrevious === false ? undefined : keepPreviousData,
      ...(opts.staleTime === undefined ? {} : { staleTime: opts.staleTime }),
    },
    qc,
  )
  const data = computed(() => query.data.value as T | undefined)
  const loading = computed(() => query.isFetching.value)
  const loaded = computed(() => query.data.value !== undefined)
  const error = computed<unknown>(() => query.error.value)
  const reload = () => query.refetch().then(() => {})
  /** Put a known answer in the cache (e.g. what a save returned). */
  const set = (next: T) => qc.setQueryData(toValue(opts.key), next)
  return { data, loading, loaded, error, reload, set }
}
