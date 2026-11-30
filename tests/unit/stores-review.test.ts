import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, nextTick, ref, watch } from 'vue'
import { PortError } from '~/services/types'

// Review fixes (002): store and plugin wiring, with Nuxt's auto-imports stubbed as globals.

const services = {
  auth: { me: vi.fn() },
  storage: { unlink: vi.fn(), status: vi.fn() },
}
const uploads = vi.hoisted(() => ({ start: vi.fn(), stop: vi.fn(), unlinked: vi.fn(), cancel: vi.fn() }))
// The stores load the upload queue on demand (dynamic import), so it is mocked as a module.
vi.mock('~/stores/uploads', () => ({ useUploadsStore: () => uploads }))
const reset = { reset: vi.fn() }

beforeEach(() => {
  vi.resetAllMocks()
  setActivePinia(createPinia())
  vi.stubGlobal('ref', ref)
  vi.stubGlobal('computed', computed)
  vi.stubGlobal('watch', watch)
  vi.stubGlobal('useServices', () => services)
  vi.stubGlobal('useUploadsStore', () => uploads)
  vi.stubGlobal('useScriptsStore', () => reset)
  vi.stubGlobal('usePlanStore', () => reset)
  vi.stubGlobal('useLinkStore', () => reset) // feature 004: setUser also resets the link host
  vi.stubGlobal('useAiStore', () => reset) // feature 005: and the AI store
})

describe('auth.init', () => {
  async function store() {
    const { useAuthStore } = await import('~/stores/auth')
    vi.stubGlobal('useStorageStore', () => reset)
    return useAuthStore()
  }

  it('treats only "unauthenticated" as signed out', async () => {
    const auth = await store()
    services.auth.me.mockRejectedValueOnce(new PortError('unauthenticated'))
    await auth.init()
    expect(auth.status).toBe('guest')
  })

  it('stays unknown on a network or server error, and the next init asks again', async () => {
    const auth = await store()
    services.auth.me.mockRejectedValueOnce(new PortError('network')).mockRejectedValueOnce(new PortError('unknown'))
    await auth.init()
    expect(auth.status).toBe('unknown')
    await auth.init()
    expect(auth.status).toBe('unknown')
    services.auth.me.mockResolvedValueOnce({ id: 'u1', email: 'a@b.c' })
    await auth.init()
    expect(auth.status).toBe('authed')
    expect(services.auth.me).toHaveBeenCalledTimes(3)
  })
})

describe('storage.unlink', () => {
  it('stops uploads (and their cached Drive tokens) after the service unlinks', async () => {
    const { useStorageStore } = await import('~/stores/storage')
    services.storage.unlink.mockResolvedValue(undefined)
    services.storage.status.mockResolvedValue({ state: 'none', accountEmail: null, syncMode: 'off' })
    await useStorageStore().unlink()
    expect(services.storage.unlink).toHaveBeenCalledOnce()
    expect(uploads.unlinked).toHaveBeenCalledOnce()
  })

  it('keeps uploading when the service refuses to unlink', async () => {
    const { useStorageStore } = await import('~/stores/storage')
    services.storage.unlink.mockRejectedValue(new PortError('network'))
    await expect(useStorageStore().unlink()).rejects.toThrow()
    expect(uploads.unlinked).not.toHaveBeenCalled()
  })
})

describe('takes.remove', () => {
  it('deletes the device take and cancels its upload through the on-demand upload queue', async () => {
    const { useTakesStore, setTakesRepo } = await import('~/stores/takes')
    const { createMemoryTakesRepo } = await import('~/services/takes')
    setTakesRepo(createMemoryTakesRepo())
    vi.stubGlobal('useStorageStore', () => reset)
    vi.stubGlobal('freeBytes', () => null)
    const takes = useTakesStore()
    takes.list = [{ id: 't1', scriptId: 's1' }] as never
    await takes.remove('t1')
    await vi.dynamicImportSettled()
    expect(takes.list).toEqual([])
    expect(uploads.cancel).toHaveBeenCalledWith('t1')
    setTakesRepo(null)
  })
})

describe('uploads plugin', () => {
  type Plugin = (app: { runWithContext: <T>(f: () => T) => T }) => void
  async function load(path: string) {
    const user = ref<{ id: string } | null>({ id: 'u1' })
    let afterEach: ((to: { path: string }) => void) | null = null
    const off = vi.fn()
    vi.stubGlobal('defineNuxtPlugin', (fn: unknown) => fn)
    vi.stubGlobal('useAuthStore', () => ({ get user() { return user.value } }))
    vi.stubGlobal('window', { location: { pathname: path }, addEventListener: vi.fn() })
    vi.stubGlobal('useRouter', () => ({ afterEach: (f: typeof afterEach) => { afterEach = f; return off } }))
    vi.resetModules()
    const plugin = (await import('~/plugins/uploads.client')).default as unknown as Plugin
    plugin({ runWithContext: f => f() })
    await vi.dynamicImportSettled()
    return { user, off, navigate: async (p: string) => { afterEach?.({ path: p }); await vi.dynamicImportSettled() } }
  }

  it('starts the queue for whoever is signed in on any layout, and stops it on sign-out', async () => {
    const { user } = await load('/app/scripts')
    expect(uploads.start).toHaveBeenCalledWith('u1')
    user.value = null
    await nextTick()
    expect(uploads.stop).toHaveBeenCalledOnce()
    user.value = { id: 'u2' }
    await nextTick()
    expect(uploads.start).toHaveBeenLastCalledWith('u2')
  })

  it('stays unloaded on the landing and starts when the studio opens', async () => {
    const { navigate, off } = await load('/')
    expect(uploads.start).not.toHaveBeenCalled()
    await navigate('/signin')
    expect(uploads.start).not.toHaveBeenCalled()
    await navigate('/app')
    expect(off).toHaveBeenCalledOnce()
    expect(uploads.start).toHaveBeenCalledWith('u1')
  })
})
