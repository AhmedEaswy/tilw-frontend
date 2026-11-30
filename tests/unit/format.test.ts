import { describe, expect, it } from 'vitest'
import { formatBytes, formatDate, formatDateTime, formatDay, formatIsoDate, formatMoney, formatNumber, formatPrice, localeTag, relativeTime } from '~/utils/format'
import { dateOnly, dateTime, money, num } from '~/utils/admin'

const iso = '2026-11-12T10:41:00Z'
const ARABIC_DIGITS = /[٠-٩]/

describe('localeTag', () => {
  it('keeps the exact tags the app used before', () => {
    expect(localeTag('ar')).toBe('ar-u-nu-latn')
    expect(localeTag('ar', { digits: 'latn' })).toBe('ar-u-nu-latn')
    expect(localeTag('ar', { digits: 'arab' })).toBe('ar-u-nu-arab')
    expect(localeTag('ar', { regional: true })).toBe('ar-EG-u-nu-latn')
    expect(localeTag('en')).toBe('en')
    expect(localeTag('en', { digits: 'arab' })).toBe('en')
    expect(localeTag('en', { regional: true })).toBe('en-GB')
  })

  it('gives Latin or Arabic-Indic digits in Arabic', () => {
    expect(new Intl.NumberFormat(localeTag('ar')).format(1234)).toBe('1,234')
    expect(new Intl.NumberFormat(localeTag('ar', { digits: 'arab' })).format(1234)).toBe('١٬٢٣٤')
    expect(new Intl.NumberFormat(localeTag('en', { digits: 'arab' })).format(1234)).toBe('1,234')
  })
})

describe('date formatters', () => {
  // The old inline versions, to prove the outputs did not change (time-zone independent).
  const old = (tag: string, o: Intl.DateTimeFormatOptions, v: string | Date = iso) => new Intl.DateTimeFormat(tag, o).format(typeof v === 'string' ? new Date(v) : v)
  const short = { day: 'numeric', month: 'short', year: 'numeric' } as const

  it('formatDate / formatDateTime match the admin output, with "—" for missing values', () => {
    expect(formatDate(iso, 'en')).toBe(old('en', short))
    expect(formatDate(iso, 'ar')).toBe(old('ar-u-nu-latn', short))
    expect(formatDateTime(iso, 'en')).toBe(old('en', { ...short, hour: '2-digit', minute: '2-digit' }))
    expect(formatDateTime(iso, 'ar')).toBe(old('ar-u-nu-latn', { ...short, hour: '2-digit', minute: '2-digit' }))
    expect(formatDateTime(iso, 'ar')).not.toMatch(ARABIC_DIGITS)
    expect(formatDate(null, 'en')).toBe('—')
    expect(formatDateTime(undefined, 'ar')).toBe('—')
  })

  it('the admin names are the same functions', () => {
    expect(dateOnly).toBe(formatDate)
    expect(dateTime).toBe(formatDateTime)
    expect(money).toBe(formatMoney)
    expect(num).toBe(formatNumber)
  })

  it('formatDay writes the long month', () => {
    const noon = '2026-11-12T12:00:00Z'
    expect(formatDay(noon, 'en')).toBe('November 12, 2026')
    expect(formatDay(noon, 'ar')).toBe('12 نوفمبر 2026')
  })

  it('formatIsoDate uses day-first dates (en-GB / ar-EG) for an ISO day', () => {
    expect(formatIsoDate('2026-11-12', 'en')).toBe('12 Nov 2026')
    expect(formatIsoDate('2026-11-12', 'ar')).toBe('12 نوفمبر 2026')
    expect(formatIsoDate('nope', 'en')).toBe('')
    expect(formatIsoDate(null, 'ar')).toBe('')
  })

  it('relativeTime speaks both languages with Latin digits', () => {
    const now = Date.parse(iso)
    expect(relativeTime(new Date(now - 3 * 86_400_000).toISOString(), 'en', now)).toBe('3 days ago')
    const ar = relativeTime(new Date(now - 3 * 86_400_000).toISOString(), 'ar', now)
    expect(ar).toBe(new Intl.RelativeTimeFormat('ar-u-nu-latn', { numeric: 'auto' }).format(-3, 'day'))
    expect(ar).not.toMatch(ARABIC_DIGITS)
  })
})

describe('number and money formatters', () => {
  it('formatNumber groups with Latin digits', () => {
    expect(formatNumber(1234567)).toBe('1,234,567')
  })

  it('formatMoney shows cents only when there are any, and a minus sign', () => {
    expect(formatMoney(118400)).toBe('$1,184')
    expect(formatMoney(41250)).toBe('$412.50')
    expect(formatMoney(-500)).toBe('−$5')
  })

  it('formatPrice keeps the plan price format (no grouping)', () => {
    expect(formatPrice(1200)).toBe('$12')
    expect(formatPrice(1250)).toBe('$12.50')
    expect(formatPrice(118400)).toBe('$1184')
  })

  it('formatBytes uses the interface language for units', () => {
    expect(formatBytes(830 * 1024 * 1024, 'en')).toBe('830 MB')
    expect(formatBytes(2.4 * 1024 ** 3, 'en')).toBe('2.4 GB')
    expect(formatBytes(512, 'ar')).toBe('512 بايت')
  })
})
