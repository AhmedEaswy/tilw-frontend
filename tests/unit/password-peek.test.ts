import { describe, expect, it } from 'vitest'
import { peekGaze, peekState } from '~/utils/passwordPeek'

describe('password peek', () => {
  const field = (shown = false, focused = false, length = 0) => ({ shown, focused, length })

  it('looks straight ahead with nothing to watch', () => {
    expect(peekState([])).toEqual({ shown: false, focused: false, progress: 0 })
    expect(peekGaze(peekState([field()]))).toEqual({ x: 0, y: 0 })
  })

  it('follows the focused field from its left end to its right end', () => {
    expect(peekGaze(peekState([field(false, true, 0)]))).toEqual({ x: -1.5, y: 1.1 })
    expect(peekGaze(peekState([field(false, true, 8)])).x).toBe(0)
    expect(peekGaze(peekState([field(false, true, 40)])).x).toBe(1.5)
  })

  it('shuts its eyes while any password on the screen is shown', () => {
    const state = peekState([field(false, true, 5), field(true)])
    expect(state.shown).toBe(true)
    expect(peekGaze(state)).toEqual({ x: 0, y: 0 })
  })

  it('reads the length of the field that has focus', () => {
    expect(peekState([field(false, false, 16), field(false, true, 4)]).progress).toBe(0.25)
  })
})
