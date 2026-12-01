import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import type { Script, ScriptPatch, ScriptSummary } from '~/services/types'
import { isPortError } from '~/services/types'
import { qk } from '~/services/query/keys'
import { invalidateQueryCache } from '~/services/query/registry'
import { countWords, firstLine, splitParagraphs } from '~/utils/text'

export type ScriptFilter = 'all' | 'pinned' | 'archived'
/** Library order: last edited, title, or number of recordings. */
export type ScriptSort = 'recent' | 'title' | 'takes'

/** Scripts per page of the library (load more). */
export const SCRIPTS_PAGE_SIZE = 20

/**
 * Scripts the person has seen, and the writes on them (US3, T040). `items` caches every script seen so far (library
 * pages, the last-opened card, the editor and reader's saves), so a row updated elsewhere stays current. The library's
 * view (filter, sort, search) lives here too so it survives leaving the page; its paged list is `useScriptLibrary`.
 * Pin / archive / rename are optimistic: the row changes at once and rolls back if the save fails.
 */
export const useScriptsStore = defineStore('scripts', () => {
  const items = ref<ScriptSummary[]>([])
  const filter = ref<ScriptFilter>('all')
  const sort = ref<ScriptSort>('recent')
  /** The sort's usual direction (newest, A to Z, most recordings) turned around. */
  const reversed = ref(false)
  const ascending = computed(() => (sort.value === 'title') !== reversed.value)
  /** The library's search (title and text, on the service); the page debounces typing into it. */
  const query = ref('')
  /** The library has shown a page since sign-in (a later failure falls back to the scripts already seen). */
  const opened = ref(false)
  /** Scripts made here since the list last changed filter, sort or search: shown at the top of "all". */
  const fresh = ref<string[]>([])

  const api = () => useServices().scripts

  /** Put fetched summaries in the cache without reordering it. */
  function remember(list: ScriptSummary[]) {
    for (const s of list) {
      const i = items.value.findIndex(x => x.id === s.id)
      if (i >= 0) items.value[i] = s
      else items.value.push(s)
    }
  }

  /** A newly picked sort starts in its usual direction. */
  function setSort(value: ScriptSort) {
    reversed.value = false
    sort.value = value
  }

  const active = computed(() => items.value.filter(s => !s.archivedAt))

  /** The "آخر نص فتحته" card: most recently opened script that is not archived. */
  const lastOpened = computed(() =>
    active.value
      .filter(s => s.lastOpenedAt)
      .sort((a, b) => b.lastOpenedAt!.localeCompare(a.lastOpenedAt!))[0] ?? null,
  )

  function upsert(s: Script | ScriptSummary) {
    const i = items.value.findIndex(x => x.id === s.id)
    const summary = 'body' in s ? toSummary(s, items.value[i]?.takeCount) : s
    if (i >= 0) items.value[i] = summary
    else items.value.unshift(summary)
  }

  /** A script made just now (created, duplicated, imported) goes to the top of the list it belongs to. */
  function added(s: Script) {
    upsert(s)
    if (filter.value === 'all') fresh.value = [s.id, ...fresh.value.filter(id => id !== s.id)]
    // The library's count and pages reload (the new script stays on top until the view changes).
    void invalidateQueryCache(qk.scripts.all)
  }

  async function create(title: string, body = '') {
    const s = await api().create({ title, body })
    added(s)
    return s
  }

  async function duplicate(id: string) {
    const s = await api().duplicate(id)
    added(s)
    return s
  }

  /**
   * Optimistic patch for list-level fields. On a version conflict the fresh server copy is taken
   * and the patch is applied once more on top of it (these fields don't overlap with editor content).
   */
  async function patch(id: string, p: Pick<ScriptPatch, 'title' | 'pinned' | 'archivedAt'>) {
    const i = items.value.findIndex(x => x.id === id)
    if (i < 0) return
    const before = items.value[i]!
    items.value[i] = { ...before, ...p } as ScriptSummary
    try {
      let saved: Script
      try {
        saved = await api().update(id, p, before.version)
      } catch (e) {
        if (!isPortError(e, 'conflict')) throw e
        const fresh = e.current as Script
        saved = await api().update(id, p, fresh.version)
      }
      upsert(saved)
      // The row on screen is already right (from the cache); other filters' pages reload when next shown.
      void invalidateQueryCache(qk.scripts.all, false)
    } catch (e) {
      const j = items.value.findIndex(x => x.id === id)
      if (j >= 0) items.value[j] = before
      throw e
    }
  }

  const rename = (id: string, title: string) => patch(id, { title: title.trim() })
  const setPinned = (id: string, pinned: boolean) => patch(id, { pinned })
  const setArchived = (id: string, archived: boolean) =>
    patch(id, { archivedAt: archived ? new Date().toISOString() : null })

  /** Delete an archived script for good (its takes stay, without a script). */
  async function remove(id: string) {
    await api().remove(id)
    items.value = items.value.filter(s => s.id !== id)
    fresh.value = fresh.value.filter(x => x !== id)
    void invalidateQueryCache(qk.scripts.all)
  }

  function reset() {
    items.value = []
    query.value = ''
    opened.value = false
    fresh.value = []
    filter.value = 'all'
  }

  return {
    items, filter, sort, reversed, ascending, setSort, query, opened, fresh, lastOpened,
    remember, create, duplicate, rename, setPinned, setArchived, remove, upsert, reset,
  }
})

/** A full script as a library row. Script details' `takes` stay out of the row; their count becomes `takeCount`. */
function toSummary(s: Script, takeCount?: number): ScriptSummary {
  const { body, marks: _m, takes, ...rest } = s as Script & { takes?: unknown[] }
  const count = Array.isArray(takes) ? takes.length : takeCount
  return {
    ...rest, excerpt: firstLine(body), wordCount: countWords(body), paragraphCount: splitParagraphs(body).length,
    ...(typeof count === 'number' ? { takeCount: count } : {}),
  }
}
