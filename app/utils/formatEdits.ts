/**
 * Undo word changes in a formatted text, as the service does on apply (backend FormatEdits::revert): the original
 * words go back, marks after a change move with the text, and a mark edge inside one moves to its edge. The changes
 * that stay keep their places. Offsets are UTF-16, as in JavaScript strings.
 */
import type { DeliveryMark, FormatEdit } from '~/services/types'

export function revertEdits(body: string, marks: DeliveryMark[], edits: FormatEdit[], ids: ReadonlySet<string>): { body: string; marks: DeliveryMark[]; edits: FormatEdit[] } {
  let text = body
  let ms = marks.map(m => ({ ...m }))
  let kept = edits.filter(e => !ids.has(e.id)).map(e => ({ ...e }))
  // From the end, so each undo leaves the earlier offsets as they are.
  for (const e of [...edits].filter(x => ids.has(x.id)).sort((a, b) => b.start - a.start)) {
    text = text.slice(0, e.start) + e.original + text.slice(e.end)
    const delta = e.original.length - (e.end - e.start)
    const newEnd = e.end + delta
    const move = (p: number, isEnd: boolean) => (p >= e.end ? p + delta : p > e.start ? (isEnd ? newEnd : e.start) : p)
    ms = ms.map(m => ({ ...m, start: move(m.start, false), end: move(m.end, true) }))
    kept = kept.map(k => (k.start >= e.end ? { ...k, start: k.start + delta, end: k.end + delta } : k))
  }
  return { body: text, marks: ms, edits: kept }
}
