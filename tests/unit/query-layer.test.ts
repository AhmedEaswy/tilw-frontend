import { afterEach, describe, expect, it, vi } from 'vitest'
import { effectScope, nextTick, ref } from 'vue'
import { usePagedQuery } from '~/composables/usePagedQuery'
import { useResource } from '~/composables/useResource'
import { useAction } from '~/composables/useAction'
import { getQueryClient } from '~/services/query/client'
import { clearQueryCache } from '~/services/query/registry'
import { fromArray, fromMeta, paginate } from '~/services/paging'
import type { Page } from '~/services/types'

// v2.4 data layer: the paged list, single resources and actions over TanStack Query.

const page = <T>(items: T[], next: string | null): Page<T> => ({ items, nextCursor: next })
/** Wait until TanStack's observers and Vue's effects have caught up. */
const until = async (ok: () => boolean) => {
  for (let i = 0; i < 100 && !ok(); i++) await new Promise(r => setTimeout(r, 0))
  await nextTick()
}
const scope = effectScope()
const run = <T>(fn: () => T) => scope.run(fn)!

afterEach(() => getQueryClient().clear())

describe('paging helpers', () => {
  it('fromMeta keeps meta and ends on hasMore=false even with a cursor', () => {
    expect(fromMeta({ data: [1], meta: { nextCursor: 'x', hasMore: false, libraryCount: 3 } })).toEqual({
      items: [1],
      nextCursor: null,
      meta: { nextCursor: 'x', hasMore: false, libraryCount: 3 },
    })
    expect(fromMeta({ data: [1], meta: { nextCursor: 'x', hasMore: true } }).nextCursor).toBe('x')
  })

  it('paginate walks an array by offset', () => {
    const rows = [1, 2, 3, 4, 5]
    expect(paginate(rows, null, 2)).toEqual(page([1, 2], '2'))
    expect(paginate(rows, '2', 2)).toEqual(page([3, 4], '4'))
    expect(paginate(rows, '4', 2)).toEqual(page([5], null))
  })

  it('fromArray reads the rows at call time', async () => {
    const rows = ref([1, 2, 3])
    const src = fromArray(() => rows.value, 2)
    rows.value = [9]
    expect(await src(null)).toEqual(page([9], null))
  })
})

describe('usePagedQuery', () => {
  it('loads the first page, more until the last, then stops', async () => {
    const fetch = vi.fn(async (c: string | null) => (c ? page([3, 4], null) : page([1, 2], 'c2')))
    const l = run(() => usePagedQuery({ key: ['t', 'more'], fetch }))
    await until(() => l.loaded.value)
    expect(l.items.value).toEqual([1, 2])
    expect(l.done.value).toBe(false)
    await l.more()
    expect(l.items.value).toEqual([1, 2, 3, 4])
    expect(l.done.value).toBe(true)
    await l.more()
    expect(fetch).toHaveBeenCalledTimes(2)
  })

  it('a filter change shows the new filter only, never a late answer for the old one', async () => {
    let release!: (v: Page<string>) => void
    const slow = new Promise<Page<string>>(r => (release = r))
    const q = ref('old')
    const l = run(() =>
      usePagedQuery({ key: () => ['t', 'filter', q.value], fetch: () => (q.value === 'old' ? slow : Promise.resolve(page(['new'], null))) }),
    )
    await nextTick()
    q.value = 'new'
    await until(() => l.items.value[0] === 'new')
    release(page(['old'], null))
    await new Promise(r => setTimeout(r, 0))
    expect(l.items.value).toEqual(['new'])
  })

  it('passes an AbortSignal and keeps the error for Retry', async () => {
    let fail = true
    const signals: AbortSignal[] = []
    const l = run(() =>
      usePagedQuery({
        key: ['t', 'err'],
        fetch: async (_c, s) => {
          signals.push(s)
          if (fail) throw new Error('down')
          return page(['x'], null)
        },
      }),
    )
    await until(() => !!l.error.value)
    expect(l.error.value).toBeTruthy()
    expect(signals[0]).toBeInstanceOf(AbortSignal)
    fail = false
    await l.reload()
    expect(l.error.value).toBeNull()
    expect(l.items.value).toEqual(['x'])
  })

  it('reload starts again from the first page; replace and remove edit rows in place', async () => {
    let n = 0
    const l = run(() =>
      usePagedQuery({ key: ['t', 'reload'], fetch: async c => (c ? page([{ id: 3 }], null) : page([{ id: ++n }, { id: 2 }], 'c')) }),
    )
    await until(() => l.loaded.value)
    await l.more()
    expect(l.items.value.map(x => x.id)).toEqual([1, 2, 3])
    await l.reload()
    expect(l.items.value.map(x => x.id)).toEqual([2, 2])
    l.replace(x => x.id === 2, { id: 7 })
    expect(l.items.value.map(x => x.id)).toEqual([7, 7])
    l.remove(x => x.id === 7)
    expect(l.isEmpty.value).toBe(true)
  })

  it('exposes the first page of the current key (totals) and a state object for the list footer', async () => {
    const l = run(() => usePagedQuery({ key: ['t', 'first'], fetch: async () => ({ ...page([1], null), total: 42 }) }))
    await until(() => l.loaded.value)
    expect(l.first.value?.total).toBe(42)
    expect(l.state.value).toMatchObject({ loaded: true, empty: false, done: true, count: 1 })
  })
})

describe('useResource and useAction', () => {
  it('loads, and an action refetches the keys it invalidates', async () => {
    let v = 1
    const r = run(() => useResource({ key: ['t', 'res'], load: async () => v }))
    await until(() => r.loaded.value)
    expect(r.data.value).toBe(1)
    const a = run(() => useAction({ run: async (x: number) => (v = x), invalidate: [['t']] }))
    await a.run(5)
    await until(() => r.data.value === 5)
    expect(r.data.value).toBe(5)
  })

  it('an action reports its error and rethrows', async () => {
    const a = run(() =>
      useAction({
        run: async () => {
          throw new Error('no')
        },
      }),
    )
    await expect(a.run(undefined)).rejects.toThrow('no')
    await until(() => !!a.error.value)
    expect(a.error.value).toBeTruthy()
  })

  it('staleTime 0 loads again for the next screen that mounts, showing the cached answer meanwhile', async () => {
    let n = 0
    const load = async () => ++n
    const a = run(() => useResource({ key: ['t', 'fresh'], load, staleTime: 0 }))
    await until(() => a.loaded.value)
    const b = run(() => useResource({ key: ['t', 'fresh'], load, staleTime: 0 }))
    expect(b.data.value).toBe(1)
    await until(() => b.data.value === 2)
    expect(n).toBe(2)
  })

  it('clearQueryCache drops every cached answer (account change)', async () => {
    const r = run(() => useResource({ key: ['t', 'clear'], load: async () => 'mine' }))
    await until(() => r.loaded.value)
    clearQueryCache()
    expect(getQueryClient().getQueryData(['t', 'clear'])).toBeUndefined()
  })
})
