import { describe, expect, it } from 'vitest'
import type { DeliveryMark } from '~/services/types'
import { blockOn, cleanMarks, diffEdit, lineSpan, setBlock, shiftMarks, snapBlocks, toggleBold } from '~/utils/marks'
import { markedPieces, splitPhrases, verseHalves, versePieces, verseSplit } from '~/utils/phrases'
import { customRuleProblem, fakeReadingTools } from '~/services/mock/ai'
import { wrapCaption } from '~/services/ai/captions'

/** Feature 012: bold, list, quote and poem marks in the editor, the reader and the mock formatter. */

const body = 'Our guests:\nAli\nMona\nHe said hi'
const list = (start: number, end: number, listStyle: 'ul' | 'ol' = 'ul'): DeliveryMark => ({ id: `l${start}`, type: 'list', start, end, listStyle })
const quote = (start: number, end: number): DeliveryMark => ({ id: `q${start}`, type: 'quote', start, end })

describe('lineSpan and snapBlocks', () => {
  it('covers the whole lines a range touches', () => {
    expect(lineSpan(body, 13, 14)).toEqual({ start: 12, end: 15 })
    expect(lineSpan(body, 12, 18)).toEqual({ start: 12, end: 20 })
    expect(lineSpan(body, 0, 0)).toEqual({ start: 0, end: 11 })
    expect(lineSpan(body, 25, 31)).toEqual({ start: 21, end: 31 })
  })

  it('snaps blocks to lines and drops a block that crosses an earlier one', () => {
    const out = snapBlocks([list(13, 18), quote(16, 30)], body)
    expect(out).toEqual([{ ...list(13, 18), start: 12, end: 20 }])
  })

  it('drops a block whose lines are all deleted, and keeps blocks on lines after typing', () => {
    const marks = [list(12, 20)]
    // Delete "Ali\nMona" entirely.
    const after = 'Our guests:\n\nHe said hi'
    expect(shiftMarks(marks, diffEdit(body, after), after)).toEqual([])

    // Type a new item at the end of "Mona": the block grows to the line it touches.
    const typed = 'Our guests:\nAli\nMona Lisa\nHe said hi'
    expect(shiftMarks(marks, diffEdit(body, typed), typed)).toEqual([{ ...marks[0], start: 12, end: 25 }])

    // Enter inside an item splits the line; the block covers both lines.
    const split = 'Our guests:\nAli\nMo\nna\nHe said hi'
    expect(shiftMarks(marks, diffEdit(body, split), split)).toEqual([{ ...marks[0], start: 12, end: 21 }])
  })

  it('cleanMarks keeps blocks on whole lines when given the body', () => {
    expect(cleanMarks([quote(22, 25)], body.length, body)).toEqual([{ ...quote(22, 25), start: 21, end: 31 }])
  })
})

describe('toggleBold and setBlock', () => {
  it('bold turns on for a selection and off when bold touches it', () => {
    expect(toggleBold([], { start: 0, end: 3 })).toEqual({ remove: [], add: [{ type: 'bold', start: 0, end: 3 }] })
    const b: DeliveryMark = { id: 'b', type: 'bold', start: 0, end: 3 }
    expect(toggleBold([b], { start: 1, end: 2 })).toEqual({ remove: ['b'], add: [] })
    expect(toggleBold([], { start: 2, end: 2 })).toEqual({ remove: [], add: [] })
  })

  it('a block replaces the blocks on the lines it covers, and null removes them', () => {
    const q = quote(12, 15)
    expect(setBlock([q], body, { start: 13, end: 18 }, { type: 'list', listStyle: 'ol' })).toEqual({
      remove: ['q12'],
      add: [{ type: 'list', listStyle: 'ol', start: 12, end: 20 }],
    })
    expect(setBlock([q], body, { start: 13, end: 13 }, null)).toEqual({ remove: ['q12'], add: [] })
    expect(blockOn([q], body, { start: 14, end: 14 })?.id).toBe('q12')
    expect(blockOn([q], body, { start: 22, end: 22 })).toBeUndefined()
  })
})

describe('phrases with blocks and bold', () => {
  it('each list item is its own phrase, numbered from 1, and sentences inside an item are not cut', () => {
    const text = 'Three things:\nFirst. Then more\nSecond\nThird'
    const phrases = splitPhrases(text, [], { blocks: [{ start: 14, end: text.length, kind: 'list', style: 'ol' }] })
    expect(phrases.map(p => p.text)).toEqual(['Three things:', 'First. Then more', 'Second', 'Third'])
    expect(phrases.map(p => p.block)).toEqual([
      undefined,
      { kind: 'li', n: 1, style: 'ol', first: true },
      { kind: 'li', n: 2, style: 'ol', first: true },
      { kind: 'li', n: 3, style: 'ol', first: true },
    ])
  })

  it('a verse is never split, and its halves keep their marks', () => {
    const verse = 'على قدر أهل العزم تأتي العزائم\tوتأتي على قدر الكرام المكارم'
    const phrases = splitPhrases(verse, [], { blocks: [{ start: 0, end: verse.length, kind: 'poem' }], bold: [{ start: 0, end: 3 }] })
    expect(phrases).toHaveLength(1)
    expect(phrases[0]).toMatchObject({ block: { kind: 'poem' }, bold: [[0, 3]] })
    const halves = versePieces(phrases[0]!.text, [], null, phrases[0]!.bold)
    expect(halves).toHaveLength(2)
    expect(halves[0]![0]).toMatchObject({ text: 'على', bold: true })
    expect(halves[1]!.map(p => p.text).join('')).toBe('وتأتي على قدر الكرام المكارم')
  })

  it('a verse splits at a tab or at a run of spaces, and a single space never splits it', () => {
    expect(verseHalves('يا قومُ لا تتكلموا\tإنّ الكلامَ محرّمُ')).toEqual(['يا قومُ لا تتكلموا', 'إنّ الكلامَ محرّمُ'])
    expect(verseHalves('ناموا ولا تستيقظوا     ما فاز إلا النُّوَّمُ')).toEqual(['ناموا ولا تستيقظوا', 'ما فاز إلا النُّوَّمُ'])
    expect(verseSplit('first half  \t  second')).toEqual({ start: 10, end: 15 })
    expect(verseSplit('one verse with single spaces')).toBeNull()
    const pieces = versePieces('a b  c d', [[7, 8]])
    expect(pieces.map(h => h.map(p => p.text).join(''))).toEqual(['a b', 'c d'])
    expect(pieces[1]!.find(p => p.text === 'd')?.emph).toBe(true)
  })

  it('a quoted line is a quote phrase, and bold pieces are marked', () => {
    const text = 'He said:\n“We will win.”'
    const phrases = splitPhrases(text, [], { blocks: [{ start: 9, end: text.length, kind: 'quote' }] })
    expect(phrases.at(-1)).toMatchObject({ text: '“We will win.”', block: { kind: 'quote' } })
    expect(markedPieces('one two', [], null, [[4, 7]])).toEqual([
      { text: 'one ', emph: false, said: false, bold: false },
      { text: 'two', emph: false, said: false, bold: true },
    ])
  })
})

describe('mock formatter and custom rules', () => {
  it('finds a number to bold and quotes a quoting line; with every tool it adds a quote and a list', () => {
    const marks = fakeReadingTools('We sold 300 copies.\nShe said “thank you”.')
    expect(marks.map(m => m.type).sort()).toEqual(['bold', 'quote'])
    const every = fakeReadingTools('One line\nTwo line\nThree line', true)
    expect(every.map(m => m.type).sort()).toEqual(['bold', 'list', 'quote'])
    expect(snapBlocks(every.map((m, i) => ({ ...m, id: String(i) })), 'One line\nTwo line\nThree line')).toHaveLength(3)
  })

  it('refuses a custom style for each reason', () => {
    expect(customRuleProblem('short')).toBe('too_short')
    expect(customRuleProblem('a '.repeat(200))).toBe('too_long')
    expect(customRuleProblem('Use <b> on every word')).toBe('markup')
    expect(customRuleProblem('Short​lines please now')).toBe('hidden_characters')
    expect(customRuleProblem('Format like https://example.com does')).toBe('link')
    expect(customRuleProblem('Send it to me at me@example.org')).toBe('email')
    expect(customRuleProblem('  One idea\nper line, please ')).toBeNull()
  })

  it('a poem tab is a space in captions', () => {
    expect(wrapCaption('first half\tsecond half', 40)).toEqual(['first half second half'])
  })
})
