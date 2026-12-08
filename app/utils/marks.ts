/**
 * Delivery marks (emphasis / pause / note / bold, and the blocks list / quote / poem) are character ranges in the
 * script body. When the body is edited, `shiftMarks` moves them so they keep pointing at the same words; blocks then
 * grow or shrink to the whole lines they touch (feature 012).
 */
import { BLOCK_TYPES, type DeliveryMark } from '~/services/types'

export const isBlock = (m: Pick<DeliveryMark, 'type'>) => (BLOCK_TYPES as readonly string[]).includes(m.type)

/** The whole lines a range touches: from the start of its first line to the end of its last (before the newline). */
export function lineSpan(body: string, start: number, end: number): { start: number; end: number } {
  const s = start > 0 ? body.lastIndexOf('\n', start - 1) + 1 : 0
  const lastChar = Math.max(s, end > start ? end - 1 : start)
  const nl = body.indexOf('\n', lastChar)
  return { start: s, end: nl < 0 ? body.length : nl }
}

/**
 * Blocks cover whole lines of `body` and never overlap: each is snapped to the lines it touches, an empty one is
 * dropped, and a block that would cross an earlier one goes.
 */
export function snapBlocks(marks: DeliveryMark[], body: string): DeliveryMark[] {
  const blocks: DeliveryMark[] = []
  const rest: DeliveryMark[] = []
  for (const m of marks) {
    if (!isBlock(m)) {
      rest.push(m)
      continue
    }
    if (m.end <= m.start) continue
    const span = lineSpan(body, m.start, m.end)
    if (!body.slice(span.start, span.end).trim()) continue
    blocks.push({ ...m, ...span })
  }
  blocks.sort((a, b) => a.start - b.start)
  const kept: DeliveryMark[] = []
  let reach = -1
  for (const b of blocks) {
    if (b.start < reach) continue
    kept.push(b)
    reach = b.end
  }
  return [...rest, ...kept].sort((a, b) => a.start - b.start || a.end - b.end)
}

export interface TextEdit {
  /** Start of the changed region (same in old and new text). */
  at: number
  /** Length of the old text that was replaced. */
  removed: number
  /** Length of the new text inserted at `at`. */
  inserted: number
}

/** Smallest single edit that turns `before` into `after` (common prefix and suffix). */
export function diffEdit(before: string, after: string): TextEdit | null {
  if (before === after) return null
  const max = Math.min(before.length, after.length)
  let p = 0
  while (p < max && before[p] === after[p]) p++
  let s = 0
  while (s < max - p && before[before.length - 1 - s] === after[after.length - 1 - s]) s++
  return { at: p, removed: before.length - p - s, inserted: after.length - p - s }
}

/** A change to the marks: ids to remove, then marks to add. */
export interface MarkChange {
  remove: string[]
  add: Omit<DeliveryMark, 'id'>[]
}

const overlaps = (m: { start: number; end: number }, s: { start: number; end: number }) => m.start < s.end && m.end > s.start

/** Feature 012: bold on the selection, or off when bold already touches it (Ctrl/⌘+B and the toolbar). */
export function toggleBold(marks: DeliveryMark[], sel: { start: number; end: number }): MarkChange {
  const on = marks.filter(m => m.type === 'bold' && overlaps(m, sel))
  if (on.length) return { remove: on.map(m => m.id), add: [] }
  return sel.end > sel.start ? { remove: [], add: [{ type: 'bold', start: sel.start, end: sel.end }] } : { remove: [], add: [] }
}

export type BlockChoice = { type: 'list'; listStyle: 'ul' | 'ol' } | { type: 'quote' } | { type: 'poem' } | null

/** The block already covering the selection's lines (the first one), if any. */
export function blockOn(marks: DeliveryMark[], body: string, sel: { start: number; end: number }): DeliveryMark | undefined {
  const span = lineSpan(body, sel.start, sel.end)
  return marks.find(m => isBlock(m) && overlaps(m, span.start === span.end ? { start: span.start, end: span.end + 1 } : span))
}

/**
 * Feature 012: make every whole line the selection touches one block (`null` removes the blocks there). Blocks the
 * lines overlap are replaced, so blocks never overlap.
 */
export function setBlock(marks: DeliveryMark[], body: string, sel: { start: number; end: number }, choice: BlockChoice): MarkChange {
  const span = lineSpan(body, sel.start, sel.end)
  const probe = span.start === span.end ? { start: span.start, end: span.end + 1 } : span
  const remove = marks.filter(m => isBlock(m) && overlaps(m, probe)).map(m => m.id)
  if (!choice || !body.slice(span.start, span.end).trim()) return { remove, add: [] }
  return { remove, add: [{ ...choice, ...span }] }
}

/** `body`, when given, is the text after the edit: blocks are then kept on its whole lines. */
export function shiftMarks(marks: DeliveryMark[], edit: TextEdit | null, body?: string): DeliveryMark[] {
  if (!edit) return marks
  const { at, removed, inserted } = edit
  const oldEnd = at + removed
  const delta = inserted - removed
  const moveStart = (x: number) => (x <= at ? x : x >= oldEnd ? x + delta : at + inserted)
  const moveEnd = (x: number) => (x <= at ? x : x >= oldEnd ? x + delta : at + inserted)

  const out: DeliveryMark[] = []
  for (const m of marks) {
    if (m.type === 'pause') {
      // A pause inside deleted text disappears; otherwise it moves with the text after it.
      if (m.start > at && m.start < oldEnd) continue
      const pos = moveStart(m.start)
      out.push({ ...m, start: pos, end: pos })
      continue
    }
    const start = moveStart(m.start)
    const end = moveEnd(m.end)
    if (end > start) out.push({ ...m, start, end })
  }
  return body === undefined ? out : snapBlocks(out, body)
}

/**
 * Clamp marks to a body length and drop broken ones (used when loading or after undo). With the body, blocks are
 * also kept on whole lines.
 */
export function cleanMarks(marks: DeliveryMark[], length: number, body?: string): DeliveryMark[] {
  const out = marks
    .map(m => ({ ...m, start: Math.max(0, Math.min(m.start, length)), end: Math.max(0, Math.min(m.end, length)) }))
    .filter(m => (m.type === 'pause' ? true : m.end > m.start))
    .sort((a, b) => a.start - b.start || a.end - b.end)
  return body === undefined ? out : snapBlocks(out, body)
}

/** Paragraph ranges [start, end) in the body, matching splitParagraphs(). */
export function paragraphRanges(body: string): { start: number; end: number }[] {
  const out: { start: number; end: number }[] = []
  const re = /[^\n]+(?:\n(?!\s*\n)[^\n]*)*/g
  for (const m of body.matchAll(re)) {
    if (m[0].trim()) out.push({ start: m.index!, end: m.index! + m[0].length })
  }
  return out
}

/** Index of the paragraph that contains (or comes right before) a caret position. */
export function paragraphAt(body: string, caret: number): number {
  const ranges = paragraphRanges(body)
  let idx = 0
  ranges.forEach((r, i) => {
    if (caret >= r.start) idx = i
  })
  return idx
}

/** All case-insensitive matches of `q` in `text` as [start, end) ranges. */
export function findAll(text: string, q: string): { start: number; end: number }[] {
  const needle = q.trim().toLowerCase()
  if (!needle) return []
  const hay = text.toLowerCase()
  const out: { start: number; end: number }[] = []
  let i = hay.indexOf(needle)
  while (i >= 0 && out.length < 500) {
    out.push({ start: i, end: i + needle.length })
    i = hay.indexOf(needle, i + needle.length)
  }
  return out
}
