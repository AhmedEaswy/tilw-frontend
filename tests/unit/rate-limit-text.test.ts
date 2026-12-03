import { describe, expect, it, vi } from 'vitest'
import { useErrorText } from '~/composables/useErrorText'
import { PortError } from '~/services/types'

const limited = (retryAfter?: number) => new PortError('rate_limited', undefined, undefined, undefined, retryAfter ? { retryAfter } : undefined)

describe('rate limit message', () => {
  it('says a minute for short waits and counts the minutes for long ones', () => {
    vi.stubGlobal('useI18n', () => ({ t: (key: string, v?: { n: number }) => (v ? `${key}:${v.n}` : key) }))
    vi.stubGlobal('useRuntimeConfig', () => ({ public: {} }))
    const text = useErrorText()
    expect(text(limited())).toBe('errors.rateLimited')
    expect(text(limited(45))).toBe('errors.rateLimited')
    expect(text(limited(2434))).toBe('errors.rateLimitedMinutes:41')
    vi.unstubAllGlobals()
  })
})
