import { describe, expect, it } from 'vitest'
import { phraseAt, readingSnapshot } from '~/utils/linkCommands'
import { DEFAULT_READING } from '~/services/types'

const units = [
  [{ text: 'One two.', words: 2 }],
  [{ text: 'Three four five.', words: 3 }, { text: 'Six seven.', words: 2 }],
]

describe('phone preview follows the highlighted phrase', () => {
  it('finds the phrase at a word position, and the one after it', () => {
    expect(phraseAt(units, 0)).toEqual({ index: 0, current: 'One two.', next: 'Three four five.' })
    expect(phraseAt(units, 4)).toEqual({ index: 1, current: 'Three four five.', next: 'Six seven.' })
    expect(phraseAt(units, 5)).toEqual({ index: 2, current: 'Six seven.', next: null })
    expect(phraseAt(units, 99)?.index).toBe(2)
    expect(phraseAt([], 0)).toBeNull()
  })

  it('sends the phrase, not the whole paragraph, as the preview', () => {
    const s = readingSnapshot({
      title: 't', paragraphs: ['One two.', 'Three four five. Six seven.'], units,
      engine: { paragraph: { value: 1 }, playing: { value: false }, progress: { value: 5 } },
      settings: DEFAULT_READING,
    })
    expect(s.paragraph).toBe(1)
    expect(s.preview).toEqual({ current: 'Six seven.', next: null })
  })
})
