import type { ScriptSummary } from '~/services/types'
import type { ScriptFilter } from '~/stores/scripts'

export interface ScriptRankQuery {
  filter: ScriptFilter
  q: string
  /** Fewest recordings first. */
  ascending: boolean
}

export interface ScriptRanking {
  /** Every matching script, in recordings order. */
  rows: ScriptSummary[]
  /** Every script the person has (archived too). */
  libraryCount: number
  /** The "آخر نص فتحته" card's script: the most recently opened active one. */
  lastOpened: ScriptSummary | null
}

/**
 * The library's "recordings" order. The service can't sort by it (recordings kept only on this device never reach
 * it), so this reads every script and orders them by the count the rows show: the service's `takeCount` plus takes
 * only on this device. The library pages the result in memory.
 */
export function useScriptRanking() {
  async function rank({ filter, q, ascending }: ScriptRankQuery): Promise<ScriptRanking> {
    const api = useServices().scripts
    const takes = useTakesStore()
    if (!takes.loaded) await takes.load().catch(() => {})
    const term = q.trim()
    const [every, matches] = await Promise.all([api.list(), term ? api.search(term).then(ids => new Set(ids)) : null])
    const sign = ascending ? 1 : -1
    const count = (s: ScriptSummary) => takes.countFor(s)
    const rows = every
      .filter(s => (filter === 'archived' ? !!s.archivedAt : !s.archivedAt && (filter !== 'pinned' || s.pinned)))
      .filter(s => !matches || matches.has(s.id))
      // Equal counts keep the newest edit first, whichever way the counts run.
      .sort((a, b) => sign * (count(a) - count(b)) || b.updatedAt.localeCompare(a.updatedAt))
    const lastOpened = every
      .filter(s => !s.archivedAt && s.lastOpenedAt)
      .sort((a, b) => b.lastOpenedAt!.localeCompare(a.lastOpenedAt!))[0] ?? null
    return { rows, libraryCount: every.length, lastOpened }
  }
  return { rank }
}
