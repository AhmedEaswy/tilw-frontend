/**
 * Voice follow (specs/007-voice-follow): where in the script is the speaker? Pure functions over words, so the
 * matching can be tested without a microphone. One script token is one unit of reader progress. Auto-imported by Nuxt.
 */
import { wordTokens } from './text'

/** How many of the latest heard words are compared. */
const HEARD = 6
/** How far back a reread can jump. */
const BACK = 40
/** Words ahead that count as normal reading. */
const NEAR = 12
/** Words ahead that count as a skip. */
const FAR = 60

export type FollowMove = 'step' | 'skip' | 'back' | 'hold'

/** One spelling for the ways Arabic and recognition write the same word. */
export function normalizeSpoken(word: string): string {
  return word
    .toLowerCase()
    .replace(/[ً-ٰٟۖ-ۭـ]/g, '') // diacritics and tatweel
    .replace(/[آأإٱ]/g, 'ا') // alef forms
    .replace(/ى/g, 'ي') // alef maksura → ya
    .replace(/ة/g, 'ه') // ta marbuta → ha
    .replace(/ؤ/g, 'و') // waw with hamza
    .replace(/ئ/g, 'ي') // ya with hamza
    .replace(/[٠-٩]/g, d => String(d.charCodeAt(0) - 0x0660))
    .replace(/[^\p{L}\p{N}]/gu, '')
}

/** Recognised speech as comparable words. */
export function spokenWords(text: string): string[] {
  return wordTokens(text).map(normalizeSpoken).filter(Boolean)
}

/**
 * The script as comparable words, from the reader's phrases in reading order. A phrase without words still takes one
 * unit of progress (as in `splitPhrases`), so it gets an empty token that nothing matches.
 */
export function scriptTokens(phrases: string[]): string[] {
  return phrases.flatMap((p) => {
    const tokens = wordTokens(p).map(normalizeSpoken)
    return tokens.length ? tokens : ['']
  })
}

function distance(a: string, b: string): number {
  let row = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const next = [i]
    for (let j = 1; j <= b.length; j++) {
      next[j] = Math.min(next[j - 1]! + 1, row[j]! + 1, row[j - 1]! + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    row = next
  }
  return row[b.length]!
}

/** Same word, allowing for the small mistakes recognition makes in longer words. */
export function sameWord(a: string, b: string): boolean {
  if (a === b) return true
  const len = Math.min(a.length, b.length)
  if (len < 4 || Math.abs(a.length - b.length) > 2) return false
  return distance(a, b) <= (len >= 8 ? 2 : 1)
}

/** Longest run of words in the same order (gaps allowed on both sides). */
function inOrder(a: string[], b: string[]): number {
  let row = new Array<number>(b.length + 1).fill(0)
  for (const x of a) {
    const next = [0]
    for (let j = 1; j <= b.length; j++) next[j] = sameWord(x, b[j - 1]!) ? row[j - 1]! + 1 : Math.max(row[j]!, next[j - 1]!)
    row = next
  }
  return row[b.length]!
}

/**
 * @param script `scriptTokens` of the whole script
 * @param heard `spokenWords` of what was said, oldest first
 * @param cursor index of the next script word expected
 * @returns the new cursor (`script.length` once the last word is said) and what happened
 */
export function followVoice(script: string[], heard: string[], cursor: number): { cursor: number; move: FollowMove } {
  const tail = heard.slice(-HEARD)
  const hold = { cursor, move: 'hold' as const }
  if (!tail.length) return hold

  let best: { cursor: number; move: FollowMove; rank: number } | null = null
  const from = Math.max(0, cursor - BACK)
  const to = Math.min(script.length - 1, cursor + FAR)
  for (let end = from; end <= to; end++) {
    // The newest word is often half heard, so the one before it may anchor the match instead.
    let used: string[] | null = null
    if (sameWord(tail.at(-1)!, script[end]!)) used = tail
    else if (tail.length > 1 && sameWord(tail.at(-2)!, script[end]!)) used = tail.slice(0, -1)
    if (!used) continue
    const score = inOrder(used, script.slice(Math.max(0, end - HEARD - 1), end + 1))
    const ahead = end + 1 - cursor
    let move: FollowMove
    if (ahead >= 0 && ahead <= NEAR) {
      // One word alone only counts when it is the very next one (or the one after).
      if (score < 2 && !(ahead >= 1 && ahead <= 2 && used === tail)) continue
      move = ahead === 0 ? 'hold' : 'step'
    } else if (ahead > NEAR) {
      if (score < 3) continue
      move = 'skip'
    } else {
      if (score < 3) continue
      move = 'back'
    }
    // Nearby reading wins over jumps; then the stronger match; then the closer one.
    const rank = (move === 'step' || move === 'hold' ? 100 : 0) + score * 10 - Math.abs(ahead) / 100
    if (!best || rank > best.rank) best = { cursor: end + 1, move, rank }
  }
  if (!best) return hold
  // Only wordless blocks left: the script is finished.
  const finished = script.slice(best.cursor).every(w => !w)
  return { cursor: finished ? script.length : best.cursor, move: best.move }
}

/**
 * One listening run. `hear` takes everything recognised so far and where the reader is. When the reader was moved
 * some other way (keyboard, tap, phone), the words said before the move no longer count.
 */
export function createVoiceSession(script: string[]) {
  let at: number | null = null
  let skip = 0
  let count = 0
  return {
    hear(text: string, cursor: number) {
      if (at !== null && cursor !== at) skip = count
      const words = spokenWords(text)
      count = words.length
      const result = followVoice(script, words.slice(skip), cursor)
      at = result.cursor
      return result
    },
  }
}
