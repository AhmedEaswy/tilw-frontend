/**
 * The one TanStack Query client for the studio and the admin console (v2.4 data layer).
 *
 * It is created on first use, from the query composables (usePagedQuery, useResource, useAction), so the library
 * ships only in the chunks of pages that fetch data and never in the landing's entry chunk. No Nuxt plugin is needed:
 * the composables hand this client to TanStack directly.
 *
 * Defaults keep the behaviour the hand-written loaders had: no automatic retry, no refetch on focus or reconnect,
 * and requests run while offline too (`networkMode: 'always'`), so the offline banner and port errors work as before.
 * A screen can opt in per query (`retry`, `refetchOnWindowFocus`).
 */
import { QueryClient } from '@tanstack/vue-query'
import { registerQueryClient } from './registry'

let client: QueryClient | null = null

export function getQueryClient(): QueryClient {
  if (!client) {
    client = new QueryClient({
      defaultOptions: {
        queries: {
          staleTime: 30_000,
          gcTime: 5 * 60_000,
          retry: false,
          refetchOnWindowFocus: false,
          refetchOnReconnect: false,
          networkMode: 'always',
        },
        mutations: { retry: false, networkMode: 'always' },
      },
    })
    registerQueryClient(client)
  }
  return client
}
