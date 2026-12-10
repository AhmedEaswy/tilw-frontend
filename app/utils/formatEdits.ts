/**
 * Undo word changes in a formatted text, as the service does on apply (backend FormatEdits::revert): the original
 * words go back, marks after a change move with the text, and a mark edge inside one moves to its edge. The changes
 * that stay keep their places. Offsets are UTF-16, as in JavaScript strings.
 */
import type { DeliveryMark, FormatEdit } from '~/services/types'

/** An undone change, where its original words now sit, with the words the formatter had put there (`word`). */
export type UndoneEdit = FormatEdit & { word: string }

export function revertEdits(body: string, marks: DeliveryMark[], edits: FormatEdit[], ids: ReadonlySet<string>): { body: string; marks: DeliveryMark[]; edits: FormatEdit[]; undone: UndoneEdit[] } {
  let text = body
  let ms = marks.map(m => ({ ...m }))
  let kept = edits.filter(e => !ids.has(e.id)).map(e => ({ ...e }))
  let undone: UndoneEdit[] = []
  // From the end, so each undo leaves the earlier offsets as they are.
  for (const e of [...edits].filter(x => ids.has(x.id)).sort((a, b) => b.start - a.start)) {
    const start = e.start
    let end = e.end
    let original = e.original
    const space = (c: string | undefined) => c !== undefined && /\s/.test(c)
    if (start === end && original !== '') {
      // Words the formatter removed come back with a space on each side that has a word.
      const before = start > 0 ? text[start - 1] : undefined
      const after = text[start]
      original = (before !== undefined && !space(before) ? ' ' : '') + original + (after !== undefined && !space(after) ? ' ' : '')
    } else if (original === '' && space(text[end]) && (start === 0 || space(text[start - 1]))) {
      // Words the formatter added go with one of the spaces around them.
      end++
    }
    const word = text.slice(e.start, e.end)
    // The original words, without the spaces added around them.
    const at = start + (original.length - original.trimStart().length)
    text = text.slice(0, start) + original + text.slice(end)
    const delta = original.length - (end - start)
    const newEnd = end + delta
    const move = (p: number, isEnd: boolean) => (p >= end ? p + delta : p > start ? (isEnd ? newEnd : start) : p)
    ms = ms.map(m => ({ ...m, start: move(m.start, false), end: move(m.end, true) }))
    kept = kept.map(k => (k.start >= end ? { ...k, start: k.start + delta, end: k.end + delta } : k))
    undone = undone.map(u => (u.start >= end ? { ...u, start: u.start + delta, end: u.end + delta } : u))
    undone.push({ ...e, start: at, end: at + e.original.length, word })
  }
  return { body: text, marks: ms, edits: kept, undone: undone.sort((a, b) => a.start - b.start) }
}
