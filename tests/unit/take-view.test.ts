import { describe, expect, it } from 'vitest'
import { viewTakes } from '~/composables/useTakeList'
import { mergeTakes, remoteAsMeta } from '~/utils/storage'
import type { RemoteTake } from '~/services/types'

const take = (id: string, o: Partial<{ scriptTitle: string; label: string; pinned: boolean; archivedAt: string | null; createdAt: string; durationMs: number }> = {}) => ({
  id, scriptTitle: 'بداية', label: undefined as string | undefined, pinned: false, archivedAt: null as string | null,
  createdAt: '2026-12-01T10:00:00Z', durationMs: 10_000, ...o,
})
const view = { filter: 'all' as const, query: '', sort: 'recent' as const, ascending: false }

describe('the recordings list view', () => {
  const list = [
    take('a', { createdAt: '2026-12-01T10:00:00Z', durationMs: 5_000, scriptTitle: 'ختام' }),
    take('b', { createdAt: '2026-12-02T10:00:00Z', durationMs: 30_000, scriptTitle: 'بداية', label: 'تجربة الصوت' }),
    take('c', { createdAt: '2026-12-03T10:00:00Z', archivedAt: '2026-12-04T00:00:00Z' }),
    take('d', { createdAt: '2026-11-30T10:00:00Z', pinned: true, scriptTitle: 'وسط' }),
  ]
  const ids = (v: Partial<typeof view> & { filter?: 'all' | 'pinned' | 'archived'; sort?: 'recent' | 'title' | 'length' }) => viewTakes(list, { ...view, ...v }).map(x => x.id)

  it('"All" leaves archived takes out and puts pinned ones first, then newest', () => {
    expect(ids({})).toEqual(['d', 'b', 'a'])
  })
  it('"Pinned" and "Archived" show only those', () => {
    expect(ids({ filter: 'pinned' })).toEqual(['d'])
    expect(ids({ filter: 'archived' })).toEqual(['c'])
  })
  it('searches the script title and the take label', () => {
    expect(ids({ query: 'ختا' })).toEqual(['a'])
    expect(ids({ query: 'الصوت' })).toEqual(['b'])
  })
  it('sorts by title or length, either way', () => {
    expect(ids({ sort: 'title', ascending: true })).toEqual(['d', 'b', 'a'])
    expect(ids({ sort: 'length', ascending: false })).toEqual(['d', 'b', 'a'])
    expect(ids({ sort: 'length', ascending: true })).toEqual(['d', 'a', 'b'])
    expect(ids({ sort: 'recent', ascending: true })).toEqual(['d', 'a', 'b'])
  })
})

describe('pin and archive from the service record', () => {
  const record: RemoteTake = {
    id: 'rt1', clientId: 'local1', scriptId: 's1', title: 'T', kind: 'audio', mime: 'audio/webm', durationMs: 1, sizeBytes: 1,
    recordedAt: '2026-12-01T00:00:00Z', starred: false, pinned: true, archivedAt: '2026-12-02T00:00:00Z', providerFileId: 'f', state: 'backed_up',
  }
  it('a Drive-only take carries them', () => {
    expect(remoteAsMeta(record)).toMatchObject({ pinned: true, archivedAt: '2026-12-02T00:00:00Z' })
  })
  it('a device take uses its own, else the record\'s', () => {
    const device = { ...remoteAsMeta(record), id: 'local1', driveOnly: undefined, pinned: undefined, archivedAt: undefined }
    expect(mergeTakes([device], [record])[0]).toMatchObject({ pinned: true, archivedAt: '2026-12-02T00:00:00Z' })
    expect(mergeTakes([{ ...device, pinned: false, archivedAt: null }], [record])[0]).toMatchObject({ pinned: false, archivedAt: null })
  })
})
