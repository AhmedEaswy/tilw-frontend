/**
 * What a signed-in port call does when the API says the session is gone (used by plugins/services.ts).
 *
 * - `guardPort` wraps a port: an `unauthenticated` rejection (401/419) or `account_suspended` calls `onEnd`, and the
 *   error is still thrown to the caller. Synchronous members pass straight through.
 * - `createSessionEnd` turns those calls into one sign-out + one redirect: several requests failing together (the
 *   library loads scripts, plan and storage at once) redirect once, and pages outside the studio/admin never redirect,
 *   so the sign-in page can't loop on its own 401s.
 */
import { isPortError } from './types'

export type SessionEndReason = 'unauthenticated' | 'suspended'

export function guardPort<T extends object>(port: T, onEnd: (reason: SessionEndReason) => void): T {
  return new Proxy(port, {
    get(target, key, receiver) {
      const value = Reflect.get(target, key, receiver)
      if (typeof value !== 'function') return value
      return (...args: unknown[]) => {
        const out = (value as (...a: unknown[]) => unknown).apply(target, args)
        if (!out || typeof (out as Promise<unknown>).catch !== 'function') return out
        return (out as Promise<unknown>).catch((e: unknown) => {
          if (isPortError(e, 'unauthenticated')) onEnd('unauthenticated')
          else if (isPortError(e, 'account_suspended')) onEnd('suspended')
          throw e
        })
      }
    },
  })
}

export interface SessionEndDeps {
  /** The current route's full path (`/app/scripts?x=1`). */
  currentPath: () => string
  /** Forget the signed-in user locally (the API session is already gone). */
  clearUser: () => void
  /** Go to sign-in; `next` is the page to come back to (absent for a suspension). */
  toSignIn: (reason: SessionEndReason, next: string) => Promise<unknown> | unknown
}

const GUARDED = /^\/(app|admin)(\/|$|\?)/

export function createSessionEnd(deps: SessionEndDeps) {
  let redirecting = false
  return async function onSessionEnd(reason: SessionEndReason): Promise<void> {
    if (redirecting) return
    const path = deps.currentPath()
    if (!GUARDED.test(path)) return
    redirecting = true
    try {
      deps.clearUser()
      await deps.toSignIn(reason, path)
    } finally {
      redirecting = false
    }
  }
}
