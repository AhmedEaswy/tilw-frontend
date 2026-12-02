/** Text helpers for scripts: words, paragraphs, duration, direction. Auto-imported by Nuxt. */

export function splitParagraphs(body: string): string[] {
  return body
    .replace(/\r\n?/g, '\n')
    .split(/\n\s*\n/)
    .map(p => p.trim())
    .filter(Boolean)
}

/** A copy's title: `wrap` adds the suffix, and the original is cut so the result fits the service's limit. */
export function copyTitle(title: string, wrap: (title: string) => string, max = 120): string {
  const room = max - wrap('').length
  let cut = ''
  for (const ch of title) {
    if (cut.length + ch.length > room) break
    cut += ch
  }
  return wrap(cut.trimEnd()).slice(0, max)
}

const WORD = /[\p{L}\p{N}][\p{L}\p{N}\p{M}'’-]*/gu

/** The words of a text, as `countWords` counts them (and so as the reader measures progress). */
export function wordTokens(text: string): string[] {
  return text.match(WORD) ?? []
}

/** Character range [start, end) of the word at `index` (as `wordTokens` numbers them), or null. */
export function wordRange(text: string, index: number): [number, number] | null {
  const m = [...text.matchAll(WORD)][index]
  return m ? [m.index!, m.index! + m[0].length] : null
}

export function countWords(text: string): number {
  return wordTokens(text).length
}

/** Whole minutes at the given pace, never less than 1 for non-empty text. */
export function estimateMinutes(words: number, wpm: number): number {
  if (words <= 0) return 0
  return Math.max(1, Math.round(words / Math.max(1, wpm)))
}

export function firstLine(body: string, max = 80): string {
  const line = body.trim().split(/\n/)[0] ?? ''
  return line.length > max ? `${line.slice(0, max - 1)}…` : line
}

/** Direction of the first strong character; used when a script's direction is 'auto'. */
export function detectDirection(text: string): 'rtl' | 'ltr' {
  const m = text.match(/[\p{Script=Arabic}\p{Script=Hebrew}]|[A-Za-zÀ-ɏ]/u)
  return m && /[\p{Script=Arabic}\p{Script=Hebrew}]/u.test(m[0]) ? 'rtl' : 'ltr'
}

/** Title from a file name: strip extension, underscores and dashes. */
export function titleFromFileName(name: string): string {
  return name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim() || name
}

/**
 * Normalise text for search: lower-case, strip Arabic diacritics and tatweel, unify alef/yeh/teh-marbuta
 * forms, so "الحلقه" finds "الحلقة" and "اول" finds "أوّل".
 */
export function foldForSearch(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFKD')
    // Strips Arabic marks and Latin accents one by one, so a class of lone combining marks is exactly what's wanted.
    // eslint-disable-next-line no-misleading-character-class
    .replace(/[\u064B-\u065F\u0670\u0640\u0300-\u036F]/g, '')
    .replace(/[إأآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ')
}

export const normalizeEmail = (e: string) => e.trim().toLowerCase()
export const isEmail = (e: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e.trim())
export const PASSWORD_MIN = 8
