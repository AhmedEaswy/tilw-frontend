/**
 * Feature 012 (canvas M): the format window's preview before anything is spent. It lays out the script's own first
 * words the way the style does: line length and pauses at the punctuation. Nothing is sent to the formatter, so the
 * tools that need it (emphasis, notes, bold, lists, quote, poem) are not drawn here.
 */
import type { DeliveryMark, FormatStyle, FormatTool } from '~/services/types'

const SENTENCE = /[.!?؟…]["»”)]*$/
const CLAUSE = /[,;:،؛]$/

export function formatSample(text: string, style: FormatStyle, tools: FormatTool[], maxWords = 70): { body: string; marks: DeliveryMark[] } {
  const words = text.split(/\s+/).filter(Boolean).slice(0, maxWords)
  const short = style === 'short_lines'
  const long = style === 'punchy'
  const pauses = tools.includes('pauses') && style !== 'punchy' && style !== 'minimal'
  const calm = style === 'calm'
  let body = ''
  let inLine = 0
  let sentences = 0
  const marks: DeliveryMark[] = []
  words.forEach((word, i) => {
    body += word
    inLine++
    const end = SENTENCE.test(word)
    const comma = CLAUSE.test(word)
    if (end) sentences++
    const sec = !pauses ? 0 : end ? (calm ? 2 : 1) : calm && comma ? 1 : 0
    if (sec) marks.push({ id: `sample-${i}`, type: 'pause', start: body.length, end: body.length, pauseSec: sec })
    if (i === words.length - 1) return
    let sep = ' '
    if (long) {
      if (end && sentences % 2 === 0) sep = '\n\n'
    } else if (end) {
      sep = '\n\n'
    } else if (short ? (comma && inLine >= 2) || inLine >= 4 : comma && inLine >= 5) {
      sep = '\n'
    }
    if (sep !== ' ') inLine = 0
    body += sep
  })
  return { body, marks }
}
