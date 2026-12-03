import { beforeEach, describe, expect, it } from 'vitest'
import { createHttpServices } from '~/services/http'
import { createMockServices } from '~/services/mock'
import { memoryKV } from '~/services/mock/db'
import { SEED_PASSWORD } from '~/services/mock/seed'
import { isPortError, type PortError } from '~/services/types'
import { googleError, readGoogleReturn, safeReturnPath } from '~/utils/signIn'

// Spec 009: Sign in with Google and "verify it's you", in both adapters, and what the finishing page reads.

const noSleep = () => Promise.resolve()
async function failure(p: Promise<unknown>): Promise<PortError | null> {
  try {
    await p
    return null
  } catch (e) {
    return isPortError(e) ? e : null
  }
}
const code = async (p: Promise<unknown>) => (await failure(p))?.code ?? 'ok'

describe('return from Google', () => {
  it('keeps only paths inside the app', () => {
    expect(['/app', '/app/scripts?x=1', '/admin/users', '/app#top'].map(safeReturnPath)).toEqual(['/app', '/app/scripts?x=1', '/admin/users', '/app#top'])
    for (const bad of ['https://evil.example/app', '//evil.example', '/apple', '/app\\evil', '/app/ x', '/', '', undefined, ['/app']]) {
      expect(safeReturnPath(bad)).toBeNull()
    }
  })

  it('reads a success with its extras', () => {
    expect(readGoogleReturn({ status: 'ok', next: '/app/recordings', created: '1', notice: 'deletion_cancelled' }))
      .toEqual({ ok: true, next: '/app/recordings', created: true, linked: false, notice: 'deletion_cancelled' })
    expect(readGoogleReturn({ status: 'ok', linked: '1', next: 'https://evil.example' })).toMatchObject({ ok: true, linked: true, next: null })
  })

  it('reads a refusal, and treats anything unknown as a plain failure', () => {
    expect(readGoogleReturn({ status: 'error', code: 'signup_closed' })).toEqual({ ok: false, next: null, code: 'signup_closed' })
    expect(readGoogleReturn({})).toMatchObject({ ok: false, code: 'google_failed' })
    expect(googleError('<script>')).toBe('google_failed')
    expect(googleError('account_suspended')).toBe('account_suspended')
  })
})

describe('Google in the mock', () => {
  let m: ReturnType<typeof createMockServices>
  beforeEach(() => {
    m = createMockServices(memoryKV(), { origin: 'http://test', sleep: noSleep })
  })
  const start = async (input: Partial<Parameters<typeof m.services.auth.googleStart>[0]> = {}) => {
    const { url } = await m.services.auth.googleStart({ intent: 'signin', locale: 'ar', ...input })
    const u = new URL(url)
    expect(u.pathname).toBe('/auth/google')
    return Object.fromEntries(u.searchParams)
  }
  const outboxCode = () => m.db.s.outbox.find(x => x.kind === 'code')!.code!

  it('signs the seed account in by its email and links Google', async () => {
    expect(await start({ next: '/app/recordings' })).toEqual({ status: 'ok', next: '/app/recordings' })
    expect((await m.services.auth.me())?.signInMethods).toEqual({ password: true, google: { email: 'layan@example.com' } })
  })

  it('refuses a new address while sign-up is by invitation, and creates it when open', async () => {
    m.db.setKnobs({ googleEmail: 'new@example.com' })
    expect(await start()).toEqual({ status: 'error', code: 'signup_closed' })
    m.knobs.admin.setSignupMode('open')
    expect(await start({ intent: 'signup' })).toEqual({ status: 'ok', created: '1' })
    expect((await m.services.auth.me())?.signInMethods).toEqual({ password: false, google: { email: 'new@example.com' } })
  })

  it('accepts an invitation for the invited address only', async () => {
    m.db.setKnobs({ googleEmail: 'other@example.com' })
    expect(await start({ intent: 'invite', invitationToken: 'demo-invite' })).toEqual({ status: 'error', code: 'invitation_email_mismatch' })
    m.db.setKnobs({ googleEmail: '' })
    expect(await start({ intent: 'invite', invitationToken: 'demo-invite' })).toEqual({ status: 'ok', created: '1' })
    expect((await m.services.auth.me())?.email).toBe('invited@example.com')
  })

  it('answers with the code the knob names', async () => {
    m.db.setKnobs({ googleError: 'google_denied' })
    expect(await start()).toEqual({ status: 'error', code: 'google_denied' })
  })

  it('lets a Google-only account verify by emailed code, set a password and then unlink', async () => {
    m.knobs.admin.setSignupMode('open')
    m.db.setKnobs({ googleEmail: 'new@example.com' })
    await start()
    expect((await failure(m.services.account.deleteAccount()))?.info?.methods).toEqual(['email_code'])
    expect(await code(m.services.account.verify({ method: 'password', password: 'x' }))).toBe('password_required')
    expect(await code(m.services.account.verify({ method: 'email_code', code: '000000' }))).toBe('code_expired')
    await m.services.account.sendVerifyCode()
    const right = outboxCode()
    expect(await code(m.services.account.verify({ method: 'email_code', code: right === '111111' ? '222222' : '111111' }))).toBe('code_invalid')
    expect((await m.services.account.verify({ method: 'email_code', code: right })).verifiedUntil).not.toBeNull()
    expect(await code(m.services.auth.unlinkGoogle())).toBe('password_required')
    await m.services.account.changePassword({ next: 'a-first-password' })
    await m.services.auth.unlinkGoogle()
    expect((await m.services.auth.me())?.signInMethods).toEqual({ password: true, google: null })
  })

  it('forgets the verification after ten minutes and at sign-out', async () => {
    await m.services.auth.signIn({ email: 'layan@example.com', password: SEED_PASSWORD })
    await m.services.account.verify({ method: 'password', password: SEED_PASSWORD })
    m.db.setKnobs({ clockOffsetMs: 11 * 60_000 })
    expect(await code(m.services.account.exportData())).toBe('verification_required')
    await m.services.account.verify({ method: 'password', password: SEED_PASSWORD })
    await m.services.auth.signOut()
    await m.services.auth.signIn({ email: 'layan@example.com', password: SEED_PASSWORD })
    expect((await m.services.account.verifyMethods()).verifiedUntil).toBeNull()
  })
})

describe('Google over HTTP', () => {
  function setup(replies: { status?: number; json?: unknown }[]) {
    const calls: { line: string; body?: unknown }[] = []
    const f = (async (url: string, init: RequestInit = {}) => {
      if (String(url).endsWith('/sanctum/csrf-cookie')) return new Response(null, { status: 204, headers: { 'X-CSRF-TOKEN': 't' } })
      calls.push({ line: `${init.method ?? 'GET'} ${String(url).replace('http://api.test', '')}`, body: init.body ? JSON.parse(String(init.body)) : undefined })
      const r = replies.shift() ?? { status: 204 }
      return new Response(r.status === 204 || (!r.status && !r.json) ? null : JSON.stringify(r.json ?? null), { status: r.status ?? 200 })
    }) as unknown as typeof fetch
    return { ...createHttpServices({ baseUrl: 'http://api.test', fetch: f, readCookie: () => null }), calls }
  }

  it('maps the routes and bodies', async () => {
    const verification = { json: { methods: ['email_code'], verifiedUntil: null } }
    const { services, calls } = setup([{ json: { url: 'https://accounts.google.com/x' } }, { status: 204 }, verification, { status: 204 }, verification])
    expect(await services.auth.googleStart({ intent: 'invite', invitationToken: 'abc', locale: 'en' })).toEqual({ url: 'https://accounts.google.com/x' })
    await services.auth.unlinkGoogle()
    await services.account.verifyMethods()
    await services.account.sendVerifyCode()
    await services.account.verify({ method: 'email_code', code: '123456' })
    expect(calls.map(c => c.line)).toEqual([
      'POST /auth/google/start', 'DELETE /api/user/social/google', 'GET /api/user/verify', 'POST /api/user/verify/email-code', 'POST /api/user/verify',
    ])
    expect(calls[0]!.body).toEqual({ intent: 'invite', invitationToken: 'abc', locale: 'en' })
    expect(calls.at(-1)!.body).toEqual({ method: 'email_code', code: '123456' })
  })

  it('reads the new error codes, with the methods on verification_required', async () => {
    const { services } = setup([
      { status: 403, json: { code: 'verification_required', message: 'x', methods: ['password', 'email_code', 'other'] } },
      { status: 410, json: { code: 'code_expired', message: 'x' } },
      { status: 409, json: { code: 'password_required', message: 'x' } },
      { status: 422, json: { code: 'google_failed', message: 'x' } },
    ])
    expect((await failure(services.account.deleteAccount()))?.info?.methods).toEqual(['password', 'email_code'])
    expect(await code(services.account.verify({ method: 'email_code', code: '1' }))).toBe('code_expired')
    expect(await code(services.auth.unlinkGoogle())).toBe('password_required')
    expect(await code(services.auth.googleStart({ intent: 'signin', locale: 'ar' }))).toBe('google_failed')
  })
})
