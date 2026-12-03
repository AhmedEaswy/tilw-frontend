import { isPortError, type VerifyMethod } from '~/services/types'

/** The question waiting for the "verify it's you" dialog (mounted once, by the app layout). */
export interface VerifyRequest {
  methods: VerifyMethod[]
  done: (verified: boolean) => void
}

export const useVerifyRequest = () => useState<VerifyRequest | null>('verify-request', () => null)

/**
 * Runs a sensitive action; when the service asks the person to verify first, opens the dialog and runs it again.
 * Resolves with `{ value }`, or null when the person closed the dialog. Every other failure is thrown as usual.
 *
 *   const remove = useVerifiedAction(() => services.account.deleteAccount())
 *   const done = await remove()
 */
export function useVerifiedAction<A extends unknown[], R>(action: (...args: A) => Promise<R>) {
  const request = useVerifyRequest()
  const services = useServices()
  return async (...args: A): Promise<{ value: R } | null> => {
    try {
      return { value: await action(...args) }
    } catch (e) {
      if (!isPortError(e, 'verification_required')) throw e
      const methods = e.info?.methods?.length ? e.info.methods : (await services.account.verifyMethods()).methods
      const verified = await new Promise<boolean>(done => (request.value = { methods, done }))
      request.value = null
      return verified ? { value: await action(...args) } : null
    }
  }
}
