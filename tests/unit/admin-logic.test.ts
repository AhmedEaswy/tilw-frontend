import { describe, expect, it, vi } from 'vitest'
import { computed, reactive, ref } from 'vue'
import { actionAvailability, actionKey, confirmsEmail, dayToIso, money, readQuery, toQuery } from '~/utils/admin'
import type { AdminUserDetail } from '~/services/types'

// Feature 006: pure helpers and the filter models. (The paged list is covered in query-layer.test.ts.)

vi.stubGlobal('computed', computed)

const person = (p: Partial<AdminUserDetail>) => ({ id: 'u1', isAdmin: false, status: 'active' as const, suspension: null, deletionDueAt: null, ...p })

describe('actionAvailability', () => {
  it('own account: suspend, reset, delete and stop-admin are disabled with "self"', () => {
    const a = actionAvailability(person({ id: 'me', isAdmin: true }), 'me')
    expect(a.suspend).toEqual({ shown: true, enabled: false, why: 'self' })
    expect(a.reset.why).toBe('self')
    expect(a.scheduleDeletion.why).toBe('self')
    expect(a.revokeAdmin).toEqual({ shown: true, enabled: false, why: 'self' })
    expect(a.makeAdmin.shown).toBe(false)
    expect(a.changePlan.enabled).toBe(true)
  })
  it('another admin: remove the flag first', () => {
    const a = actionAvailability(person({ isAdmin: true }), 'me')
    expect(a.suspend.why).toBe('isAdmin')
    expect(a.scheduleDeletion.why).toBe('isAdmin')
    expect(a.revokeAdmin.enabled).toBe(true)
  })
  it('suspended or leaving: unsuspend / cancel shown, not admin-able', () => {
    const s = actionAvailability(person({ status: 'suspended', suspension: { at: 'x', reason: 'r', byId: null, byEmail: null } }), 'me')
    expect(s.suspend.shown).toBe(false)
    expect(s.unsuspend.shown).toBe(true)
    expect(s.makeAdmin).toEqual({ shown: true, enabled: false, why: 'notActive' })
    const d = actionAvailability(person({ status: 'deletion_scheduled', deletionDueAt: 'x' }), 'me')
    expect(d.scheduleDeletion.shown).toBe(false)
    expect(d.cancelDeletion.shown).toBe(true)
  })
})

describe('helpers', () => {
  it('typed confirmation ignores case and spaces only', () => {
    expect(confirmsEmail('  Omar.H@Example.com ', 'omar.h@example.com')).toBe(true)
    expect(confirmsEmail('omar.h@example.co', 'omar.h@example.com')).toBe(false)
  })
  it('money in dollars with Latin digits', () => {
    expect(money(118400)).toBe('$1,184')
    expect(money(41250)).toBe('$412.50')
    expect(money(-800)).toBe('−$8')
  })
  it('date inputs to UTC bounds (end is exclusive)', () => {
    expect(dayToIso('2026-11-01')).toBe('2026-11-01T00:00:00.000Z')
    expect(dayToIso('2026-11-24', true)).toBe('2026-11-25T00:00:00.000Z')
    expect(dayToIso('nope')).toBeUndefined()
  })
  it('address filters keep only known keys and values', () => {
    expect(readQuery({ status: 'suspended', x: '1', plan: ['pro'] }, ['status', 'plan'] as const, { status: ['active', 'suspended'] })).toEqual({ status: 'suspended', plan: 'pro' })
    expect(readQuery({ status: 'weird' }, ['status'] as const, { status: ['active'] })).toEqual({})
    expect(toQuery({ a: 'x', b: undefined, c: '', d: 0 })).toEqual({ a: 'x', d: '0' })
  })
  it('audit action names become i18n keys', () => {
    expect(actionKey('settings.ai_key_set')).toBe('settings_ai_key_set')
  })
})

describe('filter models (one bridge per control kind)', async () => {
  const { filterModel, optionalModel, pickModel, textModel } = await import('~/composables/useFilterModels')
  it('pickModel: null in the control is an unset filter, and back', () => {
    const f = reactive<{ plan?: string }>({})
    const m = pickModel(f, 'plan')
    expect(m.value).toBeNull()
    m.value = 'pro'
    expect(f.plan).toBe('pro')
    m.value = null
    expect(f.plan).toBeUndefined()
  })
  it('filterModel and textModel: the "All" option and an empty field are an unset filter', () => {
    const f = reactive<{ state?: string; q?: string }>({ state: 'active' })
    const s = filterModel(f, 'state')
    const q = textModel(f, 'q')
    expect([s.value, q.value]).toEqual(['active', ''])
    s.value = ''
    q.value = ''
    expect(f).toEqual({})
  })
  it('optionalModel: a string field ("" = empty) as a value-or-null model', () => {
    const ends = ref('')
    const m = optionalModel(ends)
    expect(m.value).toBeNull()
    m.value = '2026-12-01'
    expect(ends.value).toBe('2026-12-01')
    m.value = null
    expect(ends.value).toBe('')
  })
})

describe('admin strings (review: split out of the studio locales)', async () => {
  const fs = await import('node:fs')
  const read = (p: string) => JSON.parse(fs.readFileSync(p, 'utf8'))
  const keys = (o: unknown, pre = ''): string[] => (o && typeof o === 'object' ? Object.entries(o as Record<string, unknown>).flatMap(([k, v]) => keys(v, `${pre}${k}.`)) : [pre.slice(0, -1)])
  it('live in i18n/admin only, with the same keys in Arabic and English', () => {
    for (const l of ['ar', 'en']) expect(read(`i18n/locales/${l}.json`).admin).toBeUndefined()
    expect(keys(read('i18n/admin/ar.json')).sort()).toEqual(keys(read('i18n/admin/en.json')).sort())
  })
  it('are merged into both languages', async () => {
    vi.doMock('~~/i18n/admin/ar.json', () => ({ default: read('i18n/admin/ar.json') }))
    vi.doMock('~~/i18n/admin/en.json', () => ({ default: read('i18n/admin/en.json') }))
    const { loadAdminMessages } = await import('~/utils/adminMessages')
    const merged: Record<string, Record<string, unknown>> = {}
    await loadAdminMessages({ mergeLocaleMessage: (l, m) => (merged[l] = m) })
    expect(Object.keys(merged).sort()).toEqual(['ar', 'en'])
    expect((merged.ar!.admin as { title: string }).title).toBe('لوحة الإدارة')
  })
})
