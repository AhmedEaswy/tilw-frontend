import { fromIsoDate } from './uiControls'

/**
 * One place for Intl locale tags and the shared date/number formatters.
 * Western (Latin) digits everywhere by default, as in the designs; a few counters use Arabic-Indic digits in Arabic.
 */

export type Digits = 'latn' | 'arab'

export interface LocaleTagOptions {
  /** Numbering system for Arabic. Default `latn`. English always uses Latin digits. */
  digits?: Digits
  /** Regional variant: `ar-EG` / `en-GB` (day-first English dates) instead of plain `ar` / `en`. */
  regional?: boolean
}

/** BCP 47 tag for Intl formatters: `ar-u-nu-latn`, `ar-u-nu-arab`, `ar-EG-u-nu-latn`, `en`, `en-GB`. */
export function localeTag(locale: string, { digits = 'latn', regional = false }: LocaleTagOptions = {}): string {
  if (locale === 'ar') return `${regional ? 'ar-EG' : 'ar'}-u-nu-${digits}`
  return regional ? 'en-GB' : 'en'
}

/** "24 Nov 2026, 10:41" in the viewer's time zone; '—' when missing. */
export function formatDateTime(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat(localeTag(locale), { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(new Date(iso))
}

/** "Nov 24, 2026"; '—' when missing. */
export function formatDate(iso: string | null | undefined, locale: string): string {
  if (!iso) return '—'
  return new Intl.DateTimeFormat(localeTag(locale), { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(iso))
}

/** "November 24, 2026" / "24 نوفمبر 2026". */
export function formatDay(iso: string | number, locale: string): string {
  return new Intl.DateTimeFormat(localeTag(locale), { day: 'numeric', month: 'long', year: 'numeric' }).format(new Date(iso))
}

/** "12 Nov 2026" / "12 نوفمبر 2026" short date for an ISO day (`YYYY-MM-DD`), or '' when it isn't one. */
export function formatIsoDate(iso: string | null | undefined, locale: string): string {
  const d = fromIsoDate(iso)
  return d ? new Intl.DateTimeFormat(localeTag(locale, { regional: true }), { day: 'numeric', month: 'short', year: 'numeric' }).format(d) : ''
}

/** "1,184" with Latin digits (English grouping in both languages, as the admin uses). */
export function formatNumber(n: number): string {
  return new Intl.NumberFormat('en').format(n)
}

/** "$1,184" / "$412.50" / "−$5": US dollars from cents, Latin digits, cents only when there are any. */
export function formatMoney(cents: number): string {
  const whole = cents % 100 === 0
  return `${cents < 0 ? '−' : ''}$${new Intl.NumberFormat('en', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: 2 }).format(Math.abs(cents) / 100)}`
}

/** "$12" / "$12.50" plan price from US cents (no grouping), Western digits in both languages. */
export function formatPrice(cents: number): string {
  const whole = cents % 100 === 0
  return `$${(cents / 100).toFixed(whole ? 0 : 2)}`
}

/** "2.4 GB" / "830 MB" with Latin digits. */
export function formatBytes(n: number, locale: string): string {
  const units = locale === 'ar' ? ['بايت', 'ك.ب', 'م.ب', 'ج.ب', 'ت.ب'] : ['B', 'KB', 'MB', 'GB', 'TB']
  let i = 0
  let v = n
  while (v >= 1024 && i < units.length - 1) {
    v /= 1024
    i++
  }
  const num = new Intl.NumberFormat('en', { maximumFractionDigits: v < 10 && i > 0 ? 1 : 0 }).format(v)
  return `${num} ${units[i]}`
}

/** "3 days ago", "yesterday", "in 4 days" in the interface language, with Latin digits as in the designs. */
export function relativeTime(iso: string, locale: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now
  const rtf = new Intl.RelativeTimeFormat(localeTag(locale), { numeric: 'auto' })
  const abs = Math.abs(diff)
  if (abs >= 86_400_000) return rtf.format(Math.round(diff / 86_400_000), 'day')
  if (abs >= 3_600_000) return rtf.format(Math.round(diff / 3_600_000), 'hour')
  return rtf.format(Math.round(diff / 60_000), 'minute')
}
