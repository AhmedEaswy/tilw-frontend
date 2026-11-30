import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick } from 'vue'
import { fromMeta } from '~/services/paging'
import { getQueryClient } from '~/services/query/client'
import { registerQueryClient } from '~/services/query/registry'

// The library's list (useScriptLibrary): sort dropdown and direction button, the recordings ranking, paging, the
// offline fallback and the store's writes. Nuxt's auto-imports are stubbed as globals.

const script = (id: string, updatedAt: string, extra: object = {}) =>
  ({ id, title: id, updatedAt, archivedAt: null, pinned: false, version: 1, ...extra })
const every = [script('a', '2026-01-03'), script('b', '2026-01-02'), script('c', '2026-01-01')]
const api = { page: vi.fn(), list: vi.fn(), search: vi.fn(), create: vi.fn(), duplicate: vi.fn(), update: vi.fn() }
const takes = {
  loaded: true,
  remoteLoaded: true,
  countByScript: new Map([['c', 2], ['b', 1]]),
  countFor(s: { id: string }) {
    return this.countByScript.get(s.id) ?? 0
  },
  load: vi.fn(),
}
const meta = (extra: object = {}) => ({ nextCursor: null, hasMore: false, libraryCount: 3, ...extra })
/** What the ScriptsPort answers: the API's `{ data, meta }` as a Page. */
const pg = (data: unknown[], extra: object = {}) => fromMeta({ data, meta: meta(extra) })

let scope = effectScope()
beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  vi.stubGlobal('useServices', () => ({ scripts: api }))
  vi.stubGlobal('useTakesStore', () => takes)
  api.page.mockResolvedValue(pg([]))
  api.list.mockResolvedValue(every)
  scope = effectScope()
  registerQueryClient(getQueryClient())
})
afterEach(() => {
  scope.stop()
  getQueryClient().clear()
})

/** Wait until TanStack's observers and Vue's effects have caught up. */
const until = async (ok: () => boolean) => {
  for (let i = 0; i < 100 && !ok(); i++) await new Promise(r => setTimeout(r, 0))
  await nextTick()
}
const settle = () => until(() => false)

async function library() {
  const { useScriptLibrary } = await import('~/composables/useScriptLibrary')
  const { useScriptsStore } = await import('~/stores/scripts')
  const lib = scope.run(() => useScriptLibrary())!
  await until(() => lib.status.value === 'ready')
  return { lib, store: useScriptsStore() }
}

describe('library sort', () => {
  it('orders by number of recordings, and the direction button turns it around', async () => {
    const { lib, store } = await library()
    api.page.mockClear()
    store.setSort('takes')
    await until(() => lib.visible.value.length === 3)
    expect(lib.visible.value.map(s => s.id)).toEqual(['c', 'b', 'a'])
    expect(api.page).not.toHaveBeenCalled()

    store.reversed = true
    await until(() => lib.visible.value[0]?.id === 'a')
    expect(lib.visible.value.map(s => s.id)).toEqual(['a', 'b', 'c'])
  })

  it('pages the recordings order in memory', async () => {
    const many = Array.from({ length: 25 }, (_, i) => script(`s${String(i).padStart(2, '0')}`, `2026-01-${String(i + 1).padStart(2, '0')}`))
    api.list.mockResolvedValue(many)
    const { lib, store } = await library()
    store.setSort('takes')
    await until(() => lib.visible.value.length === 20)
    expect(lib.footer.value.done).toBe(false)
    await lib.more()
    await until(() => lib.visible.value.length === 25)
    expect(lib.footer.value.done).toBe(true)
    expect(api.list).toHaveBeenCalledTimes(1)
  })

  it('asks the service for the other direction, and a new sort starts in its usual one', async () => {
    const { store } = await library()
    store.reversed = true
    await settle()
    expect(api.page).toHaveBeenLastCalledWith(expect.objectContaining({ sort: 'recent', dir: 'asc' }))

    store.setSort('title')
    await settle()
    expect(store.reversed).toBe(false)
    expect(store.ascending).toBe(true)
    expect(api.page).toHaveBeenLastCalledWith(expect.not.objectContaining({ dir: expect.anything() }))
  })

  it('opens with one request: the first page carries the last-opened card', async () => {
    const opened = { ...script('z', '2025-12-01'), lastOpenedAt: '2026-01-05T00:00:00Z' }
    api.page.mockResolvedValue(pg([], { libraryCount: 4, lastOpened: opened }))
    const { lib, store } = await library()
    expect(api.page).toHaveBeenCalledTimes(1)
    expect(store.lastOpened?.id).toBe('z')
    expect(lib.hasAny.value).toBe(true)
  })
})

describe('library list', () => {
  it('loads more with the service cursor and keeps a failed page for Retry', async () => {
    api.page.mockImplementation(async ({ cursor }: { cursor: string | null }) =>
      cursor
        ? pg([script('b', '2026-01-02')])
        : pg([script('a', '2026-01-03')], { nextCursor: 'p2', hasMore: true }))
    const { lib } = await library()
    expect(lib.visible.value.map(s => s.id)).toEqual(['a'])
    expect(lib.footer.value.done).toBe(false)

    api.page.mockRejectedValueOnce(new Error('offline'))
    await lib.more()
    await settle()
    expect(lib.footer.value.error).toBeInstanceOf(Error)
    expect(lib.visible.value.map(s => s.id)).toEqual(['a'])

    await lib.more()
    await until(() => lib.visible.value.length === 2)
    expect(lib.footer.value.error).toBeNull()
    expect(lib.footer.value.done).toBe(true)
    expect(api.page).toHaveBeenLastCalledWith(expect.objectContaining({ cursor: 'p2' }))
  })

  it('a failed first load is an error; a failed new search falls back to the scripts already seen', async () => {
    api.page.mockRejectedValueOnce(new Error('down'))
    const { useScriptLibrary } = await import('~/composables/useScriptLibrary')
    const { useScriptsStore } = await import('~/stores/scripts')
    const lib = scope.run(() => useScriptLibrary())!
    await until(() => lib.status.value === 'error')
    expect(lib.status.value).toBe('error')

    api.page.mockResolvedValue(pg([script('Alpha', '2026-01-02'), script('Beta', '2026-01-01')]))
    await lib.reload()
    await until(() => lib.status.value === 'ready')
    expect(lib.visible.value.map(s => s.id)).toEqual(['Alpha', 'Beta'])

    api.page.mockRejectedValue(new Error('offline'))
    useScriptsStore().query = 'alp'
    await until(() => lib.offline.value)
    expect(lib.status.value).toBe('ready')
    expect(lib.visible.value.map(s => s.id)).toEqual(['Alpha'])
    expect(lib.footer.value.done).toBe(true)
  })

  it('a new filter waits with the old rows; a new sort does not', async () => {
    let release!: (v: unknown) => void
    const { lib, store } = await library()
    api.page.mockReturnValueOnce(new Promise(r => (release = r)))
    store.filter = 'pinned'
    await settle()
    expect(lib.reloading.value).toBe(true)
    release(pg([]))
    await until(() => !lib.reloading.value)
    expect(lib.reloading.value).toBe(false)

    api.page.mockReturnValueOnce(new Promise(r => (release = r)))
    store.setSort('title')
    await settle()
    expect(lib.reloading.value).toBe(false)
    release(pg([]))
  })

  it('the search box reaches the store after a pause (one debounce point)', async () => {
    vi.useFakeTimers()
    try {
      const { useScriptLibrary, SEARCH_DEBOUNCE_MS } = await import('~/composables/useScriptLibrary')
      const { useScriptsStore } = await import('~/stores/scripts')
      const lib = scope.run(() => useScriptLibrary())!
      lib.search.value = 'he'
      await nextTick()
      lib.search.value = 'hello'
      await nextTick()
      vi.advanceTimersByTime(SEARCH_DEBOUNCE_MS - 1)
      expect(useScriptsStore().query).toBe('')
      vi.advanceTimersByTime(1)
      expect(useScriptsStore().query).toBe('hello')
    } finally {
      vi.useRealTimers()
    }
  })
})

describe('scripts store writes', () => {
  it('a duplicate goes to the top of "all" at once and the list reloads', async () => {
    api.page.mockResolvedValue(pg([script('a', '2026-01-03')]))
    const { lib, store } = await library()
    const copy = { ...script('a2', '2026-01-04'), body: 'x' }
    api.duplicate.mockResolvedValue(copy)
    api.page.mockResolvedValue(pg([script('a', '2026-01-03'), script('a2', '2026-01-04')]))
    api.page.mockClear()
    await store.duplicate('a')
    expect(lib.visible.value.map(s => s.id)).toEqual(['a2', 'a'])
    await until(() => api.page.mock.calls.length > 0)
    await settle()
    expect(lib.visible.value.map(s => s.id)).toEqual(['a2', 'a'])
  })

  it('archive hides the row at once and rolls back when the save fails', async () => {
    api.page.mockResolvedValue(pg([script('a', '2026-01-03'), script('b', '2026-01-02')]))
    const { lib, store } = await library()
    api.update.mockRejectedValueOnce(new Error('nope'))
    const saving = store.setArchived('a', true)
    expect(lib.visible.value.map(s => s.id)).toEqual(['b'])
    await expect(saving).rejects.toThrow('nope')
    expect(lib.visible.value.map(s => s.id)).toEqual(['a', 'b'])
  })
})
