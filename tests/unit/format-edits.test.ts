import { describe, expect, it } from 'vitest'
import { revertEdits } from '~/utils/formatEdits'
import type { DeliveryMark, FormatEdit } from '~/services/types'

// "ثم نكبرها شيئًا فشيئًا\nوالسر هو الاستمرار" with two spelling fixes and an emphasis after them.
const body = 'ثم نكبرها شيئًا فشيئًا\nوالسر هو الاستمرار'
const edits: FormatEdit[] = [
  { id: 'e1', start: 10, end: 15, original: 'شيئا', kind: 'spelling' },
  { id: 'e2', start: 16, end: 22, original: 'فشيئا', kind: 'spelling' },
]
const marks: DeliveryMark[] = [{ id: 'm1', type: 'emphasis', start: 32, end: 41 }]

describe('revertEdits', () => {
  it('puts one word back and moves what comes after it', () => {
    const out = revertEdits(body, marks, edits, new Set(['e1']))
    expect(out.body).toBe('ثم نكبرها شيئا فشيئًا\nوالسر هو الاستمرار')
    expect([out.marks[0]!.start, out.marks[0]!.end]).toEqual([31, 40])
    expect(out.edits).toEqual([{ ...edits[1], start: 15, end: 21 }])
    // The undone change knows where its original word sits now, and what the formatter had put there.
    expect(out.undone).toHaveLength(1)
    expect(out.body.slice(out.undone[0]!.start, out.undone[0]!.end)).toBe(edits[0]!.original)
    expect(out.undone[0]!.word).toBe(body.slice(edits[0]!.start, edits[0]!.end))
  })

  it('undoes every change', () => {
    const out = revertEdits(body, marks, edits, new Set(['e1', 'e2']))
    expect(out.body).toBe('ثم نكبرها شيئا فشيئا\nوالسر هو الاستمرار')
    expect(out.edits).toEqual([])
    expect(out.undone.map(u => out.body.slice(u.start, u.end))).toEqual(edits.map(e => e.original))
    expect(out.body.slice(out.marks[0]!.start, out.marks[0]!.end)).toBe('الاستمرار')
  })

  it('puts back removed words with their spaces, and tells where they sit', () => {
    const text = 'We will go on now'
    const out = revertEdits(text, [], [{ id: 'r', start: 7, end: 7, original: 'really', kind: 'reword' }], new Set(['r']))
    expect(out.body).toBe('We will really go on now')
    expect(out.body.slice(out.undone[0]!.start, out.undone[0]!.end)).toBe('really')
    expect(out.undone[0]!.word).toBe('')
  })

  it('changes nothing when nothing is undone', () => {
    expect(revertEdits(body, marks, edits, new Set())).toEqual({ body, marks, edits, undone: [] })
  })
})
