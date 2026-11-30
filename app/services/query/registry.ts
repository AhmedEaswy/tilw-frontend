/**
 * Lets code that must not load TanStack (the auth store, in the entry chunk) drop every cached answer, e.g. on
 * sign-out, so the next person never sees the previous person's data.
 */
interface Clearable {
  clear(): void
}

let registered: Clearable | null = null

export function registerQueryClient(c: Clearable) {
  registered = c
}

/** Forget every cached query (no-op when no data page has run yet). */
export function clearQueryCache() {
  registered?.clear()
}
