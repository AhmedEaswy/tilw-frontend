import { describe, expect, it } from 'vitest'
import { createMockServices } from '~/services/mock'
import { memoryKV } from '~/services/mock/db'
import { SEED_PASSWORD } from '~/services/mock/seed'

// Spec 009: the console tells how each person signs in.

describe('admin sign-in methods (mock)', () => {
  it('names them on rows and detail, and counts every account once in analytics', async () => {
    const m = createMockServices(memoryKV(), { origin: 'http://test', sleep: () => Promise.resolve() })
    await m.services.auth.signIn({ email: 'admin@example.com', password: SEED_PASSWORD })
    const rows = (await m.services.admin.users({})).items
    const googleOnly = rows.find(r => !r.signInMethods.password)!
    expect(googleOnly.signInMethods.google?.email).toBe(googleOnly.email)
    expect((await m.services.admin.user(googleOnly.id)).signInMethods).toEqual(googleOnly.signInMethods)

    const { signIn } = await m.services.admin.analytics(30)
    expect(signIn.passwordOnly + signIn.both + signIn.googleOnly).toBe(m.db.s.users.length)
    expect(signIn.googleOnly).toBeGreaterThan(0)
  })
})
