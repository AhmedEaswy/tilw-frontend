/**
 * Reader phrases: a paragraph is shown as short blocks, one per stop. A block ends where the speaker can
 * stop: after a sentence, at a line break the author typed, or at a pause mark. Nothing breaks inside a
 * sentence, so a gap between blocks always means "stop" and wrapping inside a block never does.
 * Auto-imported by Nuxt.
 */
import { countWords } from './text'

export interface Phrase {
  text: string
  words: number
  /** Seconds to hold after this phrase (a pause mark from the editor). */
  pause?: number
  /** Emphasised stretches, as [start, end) character offsets inside `text`. */
  emph?: [number, number][]
  /** Note for the speaker (a note mark that starts in this phrase). */
  note?: string
  /** Feature 012: bold stretches, like `emph`. */
  bold?: [number, number][]
  /** Feature 012: the block line this phrase is (a list item, a quoted line or a verse). */
  block?: PhraseBlock
}

/**
 * Feature 012: a list item (`n` counts from 1 in its list; `first` is false for a later phrase of the same item), a
 * quoted line, or a verse (a tab inside its text splits the two halves).
 */
export type PhraseBlock
  = | { kind: 'li'; n: number; style: 'ul' | 'ol'; first: boolean }
    | { kind: 'quote' }
    | { kind: 'poem' }

/** Emphasis, bold, notes and blocks inside a paragraph: character offsets from the start of the paragraph text. */
export interface RangeMarks {
  emphasis?: { start: number; end: number }[]
  notes?: { start: number; text: string }[]
  bold?: { start: number; end: number }[]
  blocks?: { start: number; end: number; kind: 'list' | 'quote' | 'poem'; style?: 'ul' | 'ol' }[]
}

/** A pause mark inside a paragraph: `offset` is a character offset from the start of the paragraph text. */
export interface PauseAt {
  offset: number
  sec: number
}

const MAX_WORDS = 14
const END = /[.!؟?…؛:]+["”»)]*\s+/g
const COMMA = /[،,]\s+/g

/** Break a long sentence at the comma nearest its middle (once, so blocks stay short but whole). */
function splitLong(text: string, from: number, out: number[]) {
  if (countWords(text) <= MAX_WORDS) return
  const mid = text.length / 2
  let best = -1
  for (const m of text.matchAll(COMMA)) {
    const at = m.index! + m[0].length
    if (at < text.length && (best < 0 || Math.abs(at - mid) < Math.abs(best - mid))) best = at
  }
  if (best > 0) out.push(from + best)
}

export function splitPhrases(text: string, pauses: PauseAt[] = [], marks: RangeMarks = {}): Phrase[] {
  const blocks = marks.blocks ?? []
  const blockAt = (x: number) => blocks.find(b => x >= b.start && x < b.end)
  const lineStart = (x: number) => (x > 0 ? text.lastIndexOf('\n', x - 1) + 1 : 0)
  const cuts = new Set<number>()
  for (const m of text.matchAll(END)) {
    const at = m.index! + m[0].length
    // Inside a block a line is one phrase: a list item or a verse ends a phrase, and nothing else cuts it.
    const b = blockAt(at)
    if (!b || lineStart(at) !== lineStart(m.index!) || at >= b.end) cuts.add(at)
  }
  for (const m of text.matchAll(/[ \t]*\n[ \t]*/g)) cuts.add(m.index! + m[0].length)
  for (const b of blocks) {
    if (b.start > 0) cuts.add(b.start)
    if (b.end < text.length) cuts.add(b.end)
  }
  for (const p of pauses) {
    // A pause cuts after the word it follows, skipping the space between.
    let at = p.offset
    while (at < text.length && /\s/.test(text[at]!)) at++
    if (at > 0 && at < text.length) cuts.add(at)
  }
  const sorted = [...cuts].sort((a, b) => a - b)
  const bounds = [0, ...sorted, text.length]
  const extra: number[] = []
  // A verse is never split; a long list item or quoted line may be, at a comma.
  for (let i = 0; i + 1 < bounds.length; i++) {
    if (blockAt(bounds[i]!)?.kind !== 'poem') splitLong(text.slice(bounds[i], bounds[i + 1]), bounds[i]!, extra)
  }
  const all = [...new Set([...bounds, ...extra])].sort((a, b) => a - b)

  const out: Phrase[] = []
  /** Per list: the line of the item last seen and its number. */
  const items = new Map<object, { line: number; n: number }>()
  for (let i = 0; i + 1 < all.length; i++) {
    const a = all[i]!
    const b = all[i + 1]!
    const raw = text.slice(a, b)
    const t = raw.trim()
    if (!t) continue
    const base = a + (raw.length - raw.trimStart().length)
    const sec = pauses.find(p => p.offset > a - 1 && p.offset <= b && text.slice(p.offset, b).trim() === '')?.sec
    const emph = (marks.emphasis ?? [])
      .map(r => [Math.max(r.start, base) - base, Math.min(r.end, base + t.length) - base] as [number, number])
      .filter(([x, y]) => y > x)
    const note = (marks.notes ?? []).filter(n => n.start >= a && n.start < b).map(n => n.text).join(' · ')
    const bold = (marks.bold ?? [])
      .map(r => [Math.max(r.start, base) - base, Math.min(r.end, base + t.length) - base] as [number, number])
      .filter(([x, y]) => y > x)
    const blk = blockAt(base)
    let block: PhraseBlock | undefined
    if (blk?.kind === 'list') {
      const line = lineStart(base)
      const seen = items.get(blk) ?? { line: -1, n: 0 }
      const first = seen.line !== line
      if (first) items.set(blk, { line, n: seen.n + 1 })
      block = { kind: 'li', n: items.get(blk)!.n, style: blk.style ?? 'ul', first }
    } else if (blk) {
      block = { kind: blk.kind }
    }
    out.push({
      text: t,
      words: Math.max(1, countWords(t)),
      ...(sec ? { pause: sec } : {}),
      ...(emph.length ? { emph } : {}),
      ...(note ? { note } : {}),
      ...(bold.length ? { bold } : {}),
      ...(block ? { block } : {}),
    })
  }
  return out
}

type Piece = ReturnType<typeof markedPieces>[number]

/**
 * Feature 012: where a verse splits into its two halves (صدر and عجز): its first tab, or else its first run of two or
 * more spaces, as people type it. `null` when the verse has no separator.
 */
export function verseSplit(text: string): { start: number; end: number } | null {
  // Spaces around a tab belong to the separator too.
  const m = /[ \u00A0]*\t[\t \u00A0]*|[ \u00A0]{2,}/.exec(text)
  return m ? { start: m.index, end: m.index + m[0].length } : null
}

/**
 * Feature 012: a verse's marked pieces per half. The halves split at the verse separator (see verseSplit); ranges are
 * moved into each half so emphasis, bold and the heard word still land on the right characters.
 */
export function versePieces(
  text: string,
  emph: [number, number][] = [],
  said: [number, number] | null = null,
  bold: [number, number][] = [],
): Piece[][] {
  const split = verseSplit(text)
  if (!split) return [markedPieces(text, emph, said, bold)]
  const part = (from: number, to: number) => {
    const shift = (r: [number, number]): [number, number] => [Math.max(r[0], from) - from, Math.min(r[1], to) - from]
    const keep = (list: [number, number][]) => list.map(shift).filter(([x, y]) => y > x)
    const s = said ? shift(said) : null
    return markedPieces(text.slice(from, to), keep(emph), s && s[1] > s[0] ? s : null, keep(bold))
  }
  return [part(0, split.start), part(split.end, text.length)]
}

/** Feature 012: a verse's two halves (split at its separator), or the whole verse when it has none. */
export function verseHalves(text: string): string[] {
  const split = verseSplit(text)
  return split ? [text.slice(0, split.start).trim(), text.slice(split.end).trim()].filter(Boolean) : [text]
}

/** A phrase cut into plain and emphasised pieces, in order. */
export function emphasisPieces(text: string, ranges: [number, number][] = []): { text: string; emph: boolean }[] {
  if (!ranges.length) return [{ text, emph: false }]
  const out: { text: string; emph: boolean }[] = []
  let at = 0
  for (const [x, y] of [...ranges].sort((p, q) => p[0] - q[0])) {
    if (x > at) out.push({ text: text.slice(at, x), emph: false })
    if (y > Math.max(x, at)) out.push({ text: text.slice(Math.max(x, at), y), emph: true })
    at = Math.max(at, y)
  }
  if (at < text.length) out.push({ text: text.slice(at), emph: false })
  return out
}

/**
 * A phrase cut into pieces at its emphasis, bold (feature 012) and the word voice follow heard last; each piece says
 * which of the three it is in.
 */
export function markedPieces(
  text: string,
  emph: [number, number][] = [],
  said: [number, number] | null = null,
  bold: [number, number][] = [],
): { text: string; emph: boolean; said: boolean; bold: boolean }[] {
  const ranges = [...emph, ...bold, ...(said ? [said] : [])]
  if (!ranges.length) return [{ text, emph: false, said: false, bold: false }]
  const cuts = new Set<number>([0, text.length])
  for (const [x, y] of ranges) {
    cuts.add(Math.max(0, Math.min(text.length, x)))
    cuts.add(Math.max(0, Math.min(text.length, y)))
  }
  const points = [...cuts].sort((p, q) => p - q)
  const inside = (list: [number, number][], a: number, b: number) => list.some(([x, y]) => x <= a && y >= b)
  const out: { text: string; emph: boolean; said: boolean; bold: boolean }[] = []
  for (let i = 0; i + 1 < points.length; i++) {
    const a = points[i]!
    const b = points[i + 1]!
    if (b <= a) continue
    out.push({ text: text.slice(a, b), emph: inside(emph, a, b), said: !!said && inside([said], a, b), bold: inside(bold, a, b) })
  }
  return out
}
