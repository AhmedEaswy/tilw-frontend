import type { PortErrorCode } from '../services/types'

/** Where a sign-in may send the person: the app's own signed-in areas only, never another site. Matches the API's rule. */
export function safeReturnPath(value: unknown): string | null {
  // eslint-disable-next-line no-control-regex
  return typeof value === 'string' && /^\/(app|admin)(?:[/?#][^\\\u0000- \u007F]*)?$/.test(value) ? value : null
}

/** The refusals the Google flow can come back with. Anything else in the address bar is reported as a plain failure. */
const GOOGLE_ERRORS: readonly PortErrorCode[] = [
  'google_failed', 'google_denied', 'google_email_unverified', 'signup_closed', 'invitation_email_mismatch',
  'token_invalid', 'token_expired', 'account_suspended', 'conflict',
]

export function googleError(code: unknown): PortErrorCode {
  return GOOGLE_ERRORS.find(c => c === code) ?? 'google_failed'
}

export type GoogleReturn
  = | { ok: true; next: string | null; created: boolean; linked: boolean; notice: 'deletion_cancelled' | null }
    | { ok: false; next: string | null; code: PortErrorCode }

/** Reads the query the API puts on /auth/google after Google sends the person back. */
export function readGoogleReturn(query: Record<string, unknown>): GoogleReturn {
  const next = safeReturnPath(query.next)
  if (query.status !== 'ok') return { ok: false, next, code: googleError(query.code) }
  return {
    ok: true,
    next,
    created: query.created === '1',
    linked: query.linked === '1',
    notice: query.notice === 'deletion_cancelled' ? 'deletion_cancelled' : null,
  }
}
