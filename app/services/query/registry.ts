/**
 * Lets code that must not load TanStack (the auth store, in the entry chunk) drop every cached answer, e.g. on
 * sign-out, so the next person never sees the previous person's data.
 */
interface Clearable {
  clear(): void
  invalidateQueries(filters: { queryKey: readonly unknown[]; refetchType?: 'active' | 'none' }): Promise<void>
}

let registered: Clearable | null = null

export function registerQueryClient(c: Clearable) {
  registered = c
}

/** Forget every cached query (no-op when no data page has run yet). */
export function clearQueryCache() {
  registered?.clear()
}

/**
 * Mark cached answers under a key prefix as out of date, for stores that write (e.g. the scripts store after a
 * create). `refetch` reloads the lists on screen now; otherwise they reload the next time they are shown.
 * No-op when no data page has run yet.
 */
export function invalidateQueryCache(queryKey: readonly unknown[], refetch = true) {
  return registered?.invalidateQueries({ queryKey, refetchType: refetch ? 'active' : 'none' }) ?? Promise.resolve()
}
