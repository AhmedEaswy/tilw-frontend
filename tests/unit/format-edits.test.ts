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
  })

  it('undoes every change', () => {
    const out = revertEdits(body, marks, edits, new Set(['e1', 'e2']))
    expect(out.body).toBe('ثم نكبرها شيئا فشيئا\nوالسر هو الاستمرار')
    expect(out.edits).toEqual([])
    expect(out.body.slice(out.marks[0]!.start, out.marks[0]!.end)).toBe('الاستمرار')
  })

  it('changes nothing when nothing is undone', () => {
    expect(revertEdits(body, marks, edits, new Set())).toEqual({ body, marks, edits })
  })
})
