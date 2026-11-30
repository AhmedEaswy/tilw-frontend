import { describe, expect, it } from 'vitest'
import { createMockServices } from '~/services/mock'
import { memoryKV } from '~/services/mock/db'
import { memoryBlobStore } from '~/services/mock/drive'
import { SEED_PASSWORD } from '~/services/mock/seed'
import { isPortError } from '~/services/types'

// Take records paged with load more (GET /api/takes?limit=), one take's record, and a script's details with its takes.

async function setup() {
  const m = createMockServices(memoryKV(), { sleep: () => Promise.resolve(), blobs: memoryBlobStore() })
  await m.services.auth.signIn({ email: 'layan@example.com', password: SEED_PASSWORD })
  await m.services.storage.connectUrl('web')
  await m.services.storage.setSyncMode('manual')
  const [script] = await m.services.scripts.list()
  const ids: string[] = []
  for (let i = 1; i <= 5; i++) {
    const r = await m.services.remoteTakes.register({
      clientId: `t${i}`, scriptId: i <= 3 ? script!.id : null, title: `Take ${i}`, kind: 'audio', mime: 'audio/webm',
      durationMs: 1000, sizeBytes: 10, recordedAt: `2026-11-2${i}T10:00:00.000Z`, starred: false,
    })
    ids.push(r.id)
  }
  return { m, script: script!, ids }
}

describe('take records: pages, details', () => {
  it('pages newest first as a Page (items, nextCursor) with meta kept, until the last page', async () => {
    const { m, ids } = await setup()
    const seen: string[] = []
    let cursor: string | null = null
    let pages = 0
    do {
      const page = await m.services.remoteTakes.page({ limit: 2, cursor })
      seen.push(...page.items.map(r => r.id))
      expect(page.meta.hasMore).toBe(page.nextCursor !== null)
      expect(page.meta.nextCursor).toBe(page.nextCursor)
      cursor = page.nextCursor
      pages++
    } while (cursor)
    expect(pages).toBe(3)
    expect(seen).toEqual([...ids].reverse())
  })

  it('reads one record, and not_found for one that is gone', async () => {
    const { m, ids } = await setup()
    expect((await m.services.remoteTakes.get(ids[0]!)).clientId).toBe('t1')
    const err = await m.services.remoteTakes.get('nope').catch(e => e)
    expect(isPortError(err, 'not_found')).toBe(true)
  })

  it('script details carry the script\'s takes, and library rows count them', async () => {
    const { m, script, ids } = await setup()
    const details = await m.services.scripts.get(script.id)
    expect(details.body).toBeTypeOf('string')
    expect(details.takes.map(r => r.id)).toEqual([ids[2], ids[1], ids[0]])
    const page = await m.services.scripts.page({ limit: 100 })
    expect(page.items.find(s => s.id === script.id)?.takeCount).toBe(3)
  })
})
