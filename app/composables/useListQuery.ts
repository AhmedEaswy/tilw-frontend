import { shallowRef } from 'vue'
import { toQuery } from '~/utils/admin'

/**
 * A list's filters, kept in the address (see useQueryFilters). Returns:
 *  - `filters`: live and writable, for the v-models of the filter controls;
 *  - `applied`: the filters once committed (without empty values). Use it in the query key and the fetch. Text
 *    filters come from `UiSearchField`, which debounces itself, so a list reloads once per change, not per keystroke.
 *
 *   const { filters, applied } = useListQuery(['q', 'plan'] as const, { allowed: { plan: PLANS } })
 *   const list = usePagedQuery({ key: () => qk.admin.users(applied.value), fetch: c => services.admin.users(applied.value, c) })
 */
export function useListQuery<K extends string>(keys: readonly K[], opts: { allowed?: Partial<Record<K, readonly string[]>> } = {}) {
  const applied = shallowRef<Partial<Record<K, string>>>({})
  const commit = () => (applied.value = toQuery(filters as Record<string, string>) as Partial<Record<K, string>>)
  const filters = useQueryFilters(keys, { ...opts, onChange: commit })
  commit()
  return { filters, applied }
}
