import { describe, expect, it, vi } from 'vitest'
import { createSessionEnd, guardPort } from '~/services/session-guard'
import { PortError } from '~/services/types'

// What happens when a signed-in call answers 401 (unauthenticated) or account_suspended.

describe('guardPort', () => {
  it('reports unauthenticated and suspended, and still rejects with the error', async () => {
    const onEnd = vi.fn()
    const port = guardPort({
      a: () => Promise.reject(new PortError('unauthenticated')),
      b: () => Promise.reject(new PortError('account_suspended')),
    }, onEnd)
    await expect(port.a()).rejects.toMatchObject({ code: 'unauthenticated' })
    await expect(port.b()).rejects.toMatchObject({ code: 'account_suspended' })
    expect(onEnd.mock.calls).toEqual([['unauthenticated'], ['suspended']])
  })

  it('ignores other errors, successes and synchronous members', async () => {
    const onEnd = vi.fn()
    const sync = { x: 1 }
    const port = guardPort({
      nf: () => Promise.reject(new PortError('not_found')),
      ok: () => Promise.resolve(7),
      uploader: () => sync,
    }, onEnd)
    await expect(port.nf()).rejects.toMatchObject({ code: 'not_found' })
    expect(await port.ok()).toBe(7)
    expect(port.uploader()).toBe(sync)
    expect(onEnd).not.toHaveBeenCalled()
  })
})

describe('createSessionEnd', () => {
  function setup(path: string) {
    let release!: () => void
    const deps = {
      currentPath: vi.fn(() => path),
      clearUser: vi.fn(),
      toSignIn: vi.fn(() => new Promise<void>(r => (release = r))),
    }
    return { deps, end: createSessionEnd(deps), release: () => release() }
  }

  it('signs out and redirects once when several requests fail together', async () => {
    const { deps, end, release } = setup('/app/scripts?q=x')
    // The library loads scripts, plan and storage at once; all three answer 401.
    const runs = [end('unauthenticated'), end('unauthenticated'), end('unauthenticated')]
    release()
    await Promise.all(runs)
    expect(deps.clearUser).toHaveBeenCalledTimes(1)
    expect(deps.toSignIn).toHaveBeenCalledTimes(1)
    expect(deps.toSignIn).toHaveBeenCalledWith('unauthenticated', '/app/scripts?q=x')
  })

  it('handles a later session end after the first redirect finished', async () => {
    const { deps, end, release } = setup('/admin/users')
    const first = end('suspended')
    release()
    await first
    const second = end('unauthenticated')
    release()
    await second
    expect(deps.toSignIn.mock.calls.map(c => c[0])).toEqual(['suspended', 'unauthenticated'])
  })

  it('never redirects outside the studio and admin (no loop on the sign-in page)', async () => {
    for (const path of ['/signin', '/signin?next=/app/scripts', '/', '/apps', '/remote']) {
      const { deps, end } = setup(path)
      await end('unauthenticated')
      expect(deps.clearUser).not.toHaveBeenCalled()
      expect(deps.toSignIn).not.toHaveBeenCalled()
    }
  })
})
