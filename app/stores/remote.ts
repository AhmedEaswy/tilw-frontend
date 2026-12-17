import { defineStore } from 'pinia'
import { createLinkRemote, localPairingStore, type LinkRemoteClient, type RemoteState } from '~/services/link/remote'
import type { CommandType, PhoneLink } from '~/services/types'

/** A short, recognisable name for the studio's panel ("iPhone", "Android phone"…). Nothing else about the phone. */
function phoneName(): string {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
  if (/iPhone/i.test(ua)) return 'iPhone'
  if (/iPad/i.test(ua)) return 'iPad'
  if (/Android/i.test(ua)) return /Mobile/i.test(ua) ? 'Android phone' : 'Android tablet'
  return 'Phone browser'
}

/**
 * Feature 004 (phone link), phone side: mirrors services/link/remote.ts for pages/remote.vue. The phone needs no
 * account; it only keeps the pairing needed to reconnect (research R9). Signed in, it also lists the person's own
 * studios waiting for a phone, to join with one tap ("Use as remote").
 */
let client: LinkRemoteClient | null = null

export const useRemoteStore = defineStore('remote', () => {
  const state = shallowRef<RemoteState | null>(null)
  /** The person's waiting studios; null while unknown (signed out, or not loaded yet). */
  const studios = ref<PhoneLink[] | null>(null)
  const studiosLoading = ref(false)

  function c(): LinkRemoteClient {
    if (client) return client
    const services = useServices()
    client = createLinkRemote({
      relay: services.relay,
      links: services.links,
      realtime: services.realtime,
      store: localPairingStore(),
      deviceName: phoneName(),
    })
    client.subscribe(s => (state.value = { ...s }))
    return client
  }

  /** Signed in: load the person's waiting studios. Never throws; a failure shows an empty list. */
  async function loadStudios() {
    studiosLoading.value = true
    try {
      studios.value = await useServices().links.joinable()
    } catch {
      studios.value = []
    } finally {
      studiosLoading.value = false
    }
  }

  return {
    state,
    studios,
    studiosLoading,
    loadStudios,
    join: (linkId: string) => c().join(linkId),
    start: (secret?: string | null) => c().start(secret),
    pairWithCode: (code: string) => c().pairWithCode(code),
    send: (type: CommandType, extra?: { paragraph?: number; wpm?: number }) => c().send(type, extra),
    leave: () => c().leave(),
    wake: () => c().wake(),
    again: () => c().again(),
  }
})
