import { createPinia, setActivePinia } from 'pinia'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, effectScope, nextTick, ref, watch } from 'vue'
import { getQueryClient } from '~/services/query/client'
import { paginate } from '~/services/paging'
import type { TakeMeta } from '~/services/takes'
import type { RemoteTake, TakeListQuery, TakePage } from '~/services/types'
import { groupByScript } from '~/composables/useTakeGroups'
import { oldestRecord, placeable, useTakeList } from '~/composables/useTakeList'

// The recordings list (v2.4): device takes stay local-first in the takes store, the service's records page through
// usePagedQuery, and useTakeList holds a take back while an older record may still come (the edge).

const at = (n: number) => new Date(Date.UTC(2026, 10, 1) + n * 60_000).toISOString()
const record = (n: number, scriptId = 's1'): RemoteTake => ({
  id: `rt${n}`, clientId: `other${n}`, scriptId, title: `Take ${n}`, kind: 'audio', mime: 'audio/webm',
  durationMs: 1000, sizeBytes: 10, recordedAt: at(n), starred: false, providerFileId: `f${n}`, state: 'backed_up',
})
const device = (n: number, scriptId = 's1'): TakeMeta => ({
  id: `t${n}`, scriptId, scriptTitle: 'S', number: n, kind: 'audio', mimeType: 'audio/webm', durationMs: 1000,
  sizeBytes: 10, starred: false, createdAt: at(n),
})

/** The service's records, newest first, paged like GET /api/takes. */
let records: RemoteTake[] = []
const page = vi.fn(async ({ limit, cursor }: TakeListQuery): Promise<TakePage> => {
  const newest = [...records].sort((a, b) => b.recordedAt.localeCompare(a.recordedAt))
  const p = paginate(newest, cursor, limit)
  return { ...p, meta: { nextCursor: p.nextCursor, hasMore: p.nextCursor !== null } }
})
const storage = { status: { linked: true }, load: vi.fn() }

const until = async (ok: () => boolean) => {
  for (let i = 0; i < 100 && !ok(); i++) await new Promise(r => setTimeout(r, 0))
  await nextTick()
}
const scope = effectScope()

beforeEach(() => {
  page.mockClear()
  records = []
  setActivePinia(createPinia())
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('useServices', () => ({ remoteTakes: { page } }))
  vi.stubGlobal('useStorageStore', () => storage)
})
afterEach(() => getQueryClient().clear())

async function list(deviceTakes: TakeMeta[], scriptId = ref<string | undefined>()) {
  const { useTakesStore } = await import('~/stores/takes')
  const takes = useTakesStore()
  takes.list = deviceTakes
  takes.loaded = true
  const l = scope.run(() => useTakeList(() => scriptId.value))!
  return { l, takes, scriptId }
}

describe('helpers', () => {
  it('oldestRecord is the earliest recordedAt, null before any page', () => {
    expect(oldestRecord([])).toBeNull()
    expect(oldestRecord([record(5), record(2), record(9)])).toBe(at(2))
  })

  it('placeable holds back takes older than the edge only while pages wait', () => {
    const rows = [device(9), device(5), device(1)]
    expect(placeable(rows, at(4), true).map(x => x.id)).toEqual(['t9', 't5'])
    expect(placeable(rows, at(4), false)).toBe(rows)
    expect(placeable(rows, null, true)).toBe(rows)
  })

  it('groupByScript keeps first-appearance order of scripts and of takes', () => {
    const g = groupByScript([device(9, 'a'), device(8, 'b'), device(7, 'a')])
    expect(g.map(x => x.map(t => t.id))).toEqual([['t9', 't7'], ['t8']])
  })
})

describe('useTakeList', () => {
  it('pages the merged list 20 at a time, reading the next record page when the shown takes run out', async () => {
    records = Array.from({ length: 30 }, (_, i) => record(i + 1))
    const { l, takes } = await list([])
    await until(() => l.hasMore.value)
    expect(l.shown.value).toHaveLength(20)
    expect(l.hasMore.value).toBe(true)
    await l.more()
    expect(page).toHaveBeenCalledTimes(2)
    expect(l.shown.value).toHaveLength(30)
    expect(l.hasMore.value).toBe(false)
    expect(l.footer.value).toMatchObject({ loaded: true, paged: true, done: true, count: 30 })
  })

  it('holds back a device take older than the records read until the next page arrives', async () => {
    records = Array.from({ length: 25 }, (_, i) => record(i + 10))
    const { l, takes } = await list([device(1)])
    await until(() => l.hasMore.value)
    expect(l.all.value).toHaveLength(21)
    expect(l.shown.value.map(x => x.id)).not.toContain('t1')
    await l.more()
    expect(l.shown.value.at(-1)!.id).toBe('t1')
  })

  it('a failed page shows the error and keeps Load more; the next try clears it', async () => {
    records = Array.from({ length: 25 }, (_, i) => record(i + 1))
    const { l, takes } = await list([])
    await until(() => l.hasMore.value)
    page.mockRejectedValueOnce(new Error('offline'))
    await l.more()
    expect(l.moreFailed.value).toBe(true)
    expect(l.hasMore.value).toBe(true)
    await l.more()
    expect(l.moreFailed.value).toBe(false)
    expect(takes.remote).toHaveLength(25)
  })

  it('a script\'s tab pages its device takes only (its records come with the script)', async () => {
    records = Array.from({ length: 25 }, (_, i) => record(i + 10, 'other'))
    const { l, takes } = await list([device(1, 's1'), device(2, 's2')], ref<string | undefined>('s1'))
    await until(() => takes.remote.length === 20 && l.footer.value.count > 0)
    expect(l.shown.value.map(x => x.id)).toEqual(['t1'])
    expect(l.hasMore.value).toBe(false)
  })
})

describe('takes store: records', () => {
  it('loadRemote refreshes the newest records and keeps the records already read', async () => {
    records = Array.from({ length: 25 }, (_, i) => record(i + 1))
    const { useTakesStore } = await import('~/stores/takes')
    const takes = useTakesStore()
    await takes.remotePage(null)
    await takes.remotePage('20')
    expect(takes.remote).toHaveLength(25)
    records = [...records, { ...record(26) }]
    records[24] = { ...records[24]!, starred: true }
    await takes.loadRemote()
    expect(takes.remote).toHaveLength(26)
    expect(takes.remote.find(r => r.id === 'rt25')!.starred).toBe(true)
    expect(takes.remoteLoaded).toBe(true)
  })
})
