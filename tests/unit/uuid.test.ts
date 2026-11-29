import { afterEach, describe, expect, it, vi } from 'vitest'
import { uuid } from '../../app/utils/uuid'

const V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

describe('uuid', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('uses randomUUID when there is one', () => {
    expect(uuid()).toMatch(V4)
  })

  it('builds a v4 UUID on plain http (no randomUUID, as on a LAN IP)', () => {
    const real = globalThis.crypto
    vi.stubGlobal('crypto', { getRandomValues: real.getRandomValues.bind(real) })
    const ids = new Set(Array.from({ length: 50 }, () => uuid()))
    expect(ids.size).toBe(50)
    for (const id of ids) expect(id).toMatch(V4)
  })
})
