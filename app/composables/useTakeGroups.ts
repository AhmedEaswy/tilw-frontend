import { computed, toValue, type MaybeRefOrGetter } from 'vue'
import type { TakeMeta } from '~/services/takes'

/** Takes (newest first) grouped by script in first-appearance order: newest script activity first, each group newest take first. */
export function groupByScript<T extends Pick<TakeMeta, 'scriptId'>>(takes: readonly T[]): T[][] {
  const by = new Map<string, T[]>()
  for (const x of takes) (by.get(x.scriptId) ?? by.set(x.scriptId, []).get(x.scriptId)!).push(x)
  return [...by.values()]
}

/** The desktop recordings list (6:74): the shown takes grouped by script. */
export function useTakeGroups(takes: MaybeRefOrGetter<readonly TakeMeta[]>) {
  return computed(() => groupByScript(toValue(takes)))
}
