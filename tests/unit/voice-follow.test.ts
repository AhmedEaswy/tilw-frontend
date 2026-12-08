/** Voice follow (specs/007-voice-follow): the matcher, a listening run and the heard-word mark. */
import { describe, expect, it } from 'vitest'
import { markedPieces, splitPhrases } from '~/utils/phrases'
import { wordRange } from '~/utils/text'
import { createVoiceSession, followVoice, normalizeSpoken, sameWord, scriptTokens, spokenWords, type FollowMove } from '~/utils/voiceFollow'

const TEXT = `كل حكاية تبدأ بسؤال صغير. قبل أن أفتح الكاميرا، كتبت على الورق سؤالاً واحداً.
ماذا أريد أن يبقى معكم بعد هذه الحلقة؟ في البداية سأحكي لكم عن أول فيديو صورته في حياتي.
كان الصوت سيئاً والإضاءة أسوأ، لكن الفكرة كانت واضحة. ومن يومها تعلمت أن الوضوح أهم من المعدات.`

const phrasesOf = (text: string) => splitPhrases(text)
const tokensOf = (text: string) => scriptTokens(phrasesOf(text).map(p => p.text))
const script = tokensOf(TEXT)

/** Feeds spoken words one at a time, as interim results do. */
function speak(said: string, from: { cursor: number; heard: string[] } = { cursor: 0, heard: [] }, tokens = script) {
  let cursor = from.cursor
  const heard = [...from.heard]
  const moves: FollowMove[] = []
  for (const w of spokenWords(said)) {
    heard.push(w)
    const r = followVoice(tokens, heard, cursor)
    cursor = r.cursor
    moves.push(r.move)
  }
  return { cursor, heard, moves }
}

/** The cursor right after `phrase` is said. */
function after(phrase: string, tokens = script): number {
  const p = spokenWords(phrase)
  const i = tokens.findIndex((_, k) => p.every((w, n) => tokens[k + n] === w))
  expect(i, `not in script: ${phrase}`).toBeGreaterThanOrEqual(0)
  return i + p.length
}

describe('words', () => {
  it('normalises Arabic spelling differences', () => {
    expect(normalizeSpoken('أُحِبُّ')).toBe(normalizeSpoken('احب'))
    expect(normalizeSpoken('الحلقة؟')).toBe(normalizeSpoken('الحلقه'))
    expect(normalizeSpoken('١٢')).toBe('12')
  })

  it('forgives small mistakes in long words only', () => {
    expect(sameWord(normalizeSpoken('الكاميرا'), normalizeSpoken('الكامرا'))).toBe(true)
    expect(sameWord('من', 'عن')).toBe(false)
  })

  it('has one script token per unit of reader progress', () => {
    const text = `Hello, world... 3.5 times!\n— — —\nمرة،وبعدين content-creation. 🎬`
    const phrases = phrasesOf(text)
    expect(scriptTokens(phrases.map(p => p.text))).toHaveLength(phrases.reduce((n, p) => n + p.words, 0))
  })
})

describe('createVoiceSession', () => {
  it('follows the growing transcript', () => {
    const session = createVoiceSession(script)
    const a = session.hear('كل حكاية تبدأ', 0)
    expect(a.cursor).toBe(3)
    expect(session.hear('كل حكاية تبدأ بسؤال صغير', a.cursor).cursor).toBe(5)
  })

  it('forgets words said before the reader was moved by hand', () => {
    const session = createVoiceSession(script)
    session.hear('كل حكاية تبدأ بسؤال صغير', 0)
    // Moved ahead with the keyboard: the old words must not pull it back.
    expect(session.hear('كل حكاية تبدأ بسؤال صغير', 40).cursor).toBe(40)
  })
})

describe('the heard word on the reading surface', () => {
  it('finds a word by its number', () => {
    expect(wordRange('قبل أن، أفتح', 2)).toEqual([8, 12])
    expect(wordRange('قبل', 1)).toBeNull()
  })

  it('cuts it out, keeping emphasis', () => {
    expect(markedPieces('one two three', [[4, 13]], [8, 13])).toEqual([
      { text: 'one ', emph: false, said: false, bold: false },
      { text: 'two ', emph: true, said: false, bold: false },
      { text: 'three', emph: true, said: true, bold: false },
    ])
    expect(markedPieces('one two')).toEqual([{ text: 'one two', emph: false, said: false, bold: false }])
  })
})

describe('followVoice', () => {
  it('reads straight through', () => {
    expect(speak('كل حكاية تبدأ بسؤال صغير قبل أن أفتح الكاميرا').cursor).toBe(after('أفتح الكاميرا'))
  })

  it('tolerates wrong and missing words', () => {
    expect(speak('كل حكاية تبدا بسوال قبل ان افتح الكامرا').cursor).toBe(after('أفتح الكاميرا'))
  })

  it('holds while the speaker goes off script, then picks up', () => {
    const a = speak('كل حكاية تبدأ بسؤال صغير')
    const b = speak('يعني خلوني اقولكم حاجة مهمة جدا النهارده', a)
    expect(b.cursor).toBe(a.cursor)
    expect(speak('قبل أن أفتح الكاميرا', b).cursor).toBe(after('أفتح الكاميرا'))
  })

  it('follows a skipped sentence', () => {
    const b = speak('في البداية سأحكي لكم', speak('كل حكاية تبدأ بسؤال صغير'))
    expect(b.cursor).toBe(after('سأحكي لكم'))
    expect(b.moves).toContain('skip')
  })

  it('goes back when a line is read again', () => {
    const a = speak('كل حكاية تبدأ بسؤال صغير قبل أن أفتح الكاميرا كتبت على الورق سؤالا واحدا ماذا أريد أن يبقى')
    const b = speak('قبل أن أفتح الكاميرا', a)
    expect(b.cursor).toBe(after('أفتح الكاميرا'))
    expect(b.moves).toContain('back')
  })

  it('does not jump on a stray word', () => {
    const a = speak('كل حكاية تبدأ')
    expect(speak('الحلقة', a).cursor).toBe(a.cursor)
  })

  it('takes the nearer of two identical lines', () => {
    const tokens = tokensOf('اشترك في القناة الآن. ثم نبدأ الدرس الأول معا. اشترك في القناة الآن.')
    const first = speak('اشترك في القناة الآن', undefined, tokens)
    expect(first.cursor).toBe(4)
    expect(speak('ثم نبدأ الدرس الأول معا اشترك في القناة الآن', first, tokens).cursor).toBe(tokens.length)
  })

  it('carries on past a number said in words', () => {
    const tokens = tokensOf('عندي 3 نصايح مهمة لكل مبتدئ')
    expect(speak('عندي ثلاث نصايح مهمة', undefined, tokens).cursor).toBe(4)
  })

  it('follows mixed Arabic and English', () => {
    const tokens = tokensOf('النهارده هنتكلم عن Content Creation وإزاي تبدأ')
    expect(speak('النهارده هنتكلم عن content creation وازاي', undefined, tokens).cursor).toBe(6)
  })

  it('reaches the end, also when only a wordless block follows', () => {
    expect(speak('أهم من المعدات', { cursor: script.length - 6, heard: [] }).cursor).toBe(script.length)
    const tokens = tokensOf('شكرا لكم جميعا.\n🎬')
    expect(speak('شكرا لكم جميعا', undefined, tokens).cursor).toBe(tokens.length)
  })

  it('does nothing without words', () => {
    expect(followVoice(script, [], 3)).toEqual({ cursor: 3, move: 'hold' })
    expect(followVoice([], ['كل'], 0)).toEqual({ cursor: 0, move: 'hold' })
  })
})
