/**
 * "Use as remote" (2026-12-17): a signed-in browser lists the person's own studios waiting for a phone and joins one
 * with a tap, with no code and no approval, as a phone browser with its own credential.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createMockServices } from '~/services/mock'
import { memoryKV } from '~/services/mock/db'
import { createMockHub, memoryNetwork } from '~/services/mock/realtime'
import { SEED_PASSWORD } from '~/services/mock/seed'
import { createLinkHost, type LinkPlayer } from '~/services/link/host'
import { createLinkRemote, memoryPairingStore } from '~/services/link/remote'
import type { LinkCommand, StudioState } from '~/services/types'

const noSleep = () => Promise.resolve()
const flush = async (n = 12) => { for (let i = 0; i < n; i++) await new Promise(r => setTimeout(r, 0)) }

async function setup() {
  const kv = memoryKV()
  const net = memoryNetwork()
  const tab = () => createMockServices(kv, { origin: 'http://test', sleep: noSleep, hub: createMockHub({ bus: net.bus(), beatMs: 0 }) })
  const studioTab = tab()
  await studioTab.services.auth.signIn({ email: 'layan@example.com', password: SEED_PASSWORD })
  const phoneTab = tab()
  const scriptId = (await studioTab.services.scripts.list())[0]!.id
  const host = createLinkHost({ ...studioTab.services, coalesceMs: 0 })
  const applied: LinkCommand[] = []
  const player: LinkPlayer = {
    scriptId,
    apply: (cmd) => { applied.push(cmd); return { result: 'applied' } },
    snapshot: (): Omit<StudioState, 'seq'> => ({
      scriptTitle: 'افتتاحية', paragraph: 0, paragraphCount: 3, playing: false, mode: 'constant', wpm: 120, fontSize: 'M',
      recording: { state: 'unavailable' }, preview: { current: 'نص', next: 'التالي' },
    }),
  }
  host.setPlayer(player)
  await host.open(scriptId)
  return { studioTab, phoneTab, host, applied, scriptId }
}

describe('Use as remote: join your own waiting studio', () => {
  let t: Awaited<ReturnType<typeof setup>>
  beforeEach(async () => (t = await setup()))
  afterEach(() => t.host.reset())

  it('lists the waiting studio and joins it with one tap, no code and no approval', async () => {
    await t.phoneTab.services.auth.signIn({ email: 'layan@example.com', password: SEED_PASSWORD })
    const studios = await t.phoneTab.services.links.joinable()
    expect(studios.map(s => s.id)).toEqual([t.host.state.link!.id])

    const remote = createLinkRemote({
      relay: t.phoneTab.services.relay, links: t.phoneTab.services.links, realtime: t.phoneTab.services.realtime,
      store: memoryPairingStore(),
    })
    await remote.join(studios[0]!.id)
    await flush()
    expect(remote.state.phase).toBe('connected')

    await remote.send('play')
    await flush()
    expect(t.applied.map(c => c.type)).toEqual(['play'])
    // Connected: no longer waiting.
    expect(await t.phoneTab.services.links.joinable()).toEqual([])
    remote.dispose()
  })

  it('a remote without a session (no links port) cannot join, and says so', async () => {
    const remote = createLinkRemote({ relay: t.phoneTab.services.relay, realtime: t.phoneTab.services.realtime, store: memoryPairingStore() })
    await remote.join(t.host.state.link!.id)
    expect(remote.state.phase).toBe('start')
    expect(remote.state.pairError).toBe('invalid')
  })
})
