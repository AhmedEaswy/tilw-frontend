import { describe, expect, it } from 'vitest'
import { readFormatStream } from '~/services/http/formatStream'
import { PortError } from '~/services/types'

function ndjson(lines: unknown[], split = 7): Response {
  const text = lines.map(l => JSON.stringify(l)).join('\n') + '\n'
  const bytes = new TextEncoder().encode(text)
  // Delivered in small pieces, so lines arrive cut in the middle as they do over the network.
  const body = new ReadableStream<Uint8Array>({
    start(c) {
      for (let i = 0; i < bytes.length; i += split) c.enqueue(bytes.slice(i, i + split))
      c.close()
    },
  })
  return new Response(body, { headers: { 'Content-Type': 'application/x-ndjson' } })
}

describe('readFormatStream', () => {
  it('reports each step, then answers the suggestion', async () => {
    const steps: string[] = []
    const s = await readFormatStream(ndjson([
      { type: 'step', step: 'reading', words: 9, parts: 1 },
      { type: 'step', step: 'writing', parts: 2 },
      { type: 'step', step: 'checking' },
      { type: 'step', step: 'saving' },
      { type: 'result', status: 201, body: { id: 'fs1', body: 'نص' } },
    ]), p => steps.push(p.parts ? `${p.step}:${p.parts}` : p.step))
    expect(steps).toEqual(['reading:1', 'writing:2', 'checking', 'saving'])
    expect(s).toMatchObject({ id: 'fs1', body: 'نص' })
  })

  it('throws the same error the plain request would', async () => {
    const e = await readFormatStream(ndjson([
      { type: 'step', step: 'writing', parts: 1 },
      { type: 'step', step: 'retrying', parts: 1 },
      { type: 'error', status: 503, body: { code: 'ai_unavailable', message: 'x', reason: 'changed_words' }, retryAfter: null },
    ])).catch(err => err)
    expect(e).toBeInstanceOf(PortError)
    expect(e.code).toBe('ai_unavailable')
    expect(e.info?.reason).toBe('changed_words')
  })

  it('carries Retry-After from an error line', async () => {
    const e = await readFormatStream(ndjson([{ type: 'error', status: 503, body: { code: 'ai_unavailable', reason: 'timeout' }, retryAfter: '30' }])).catch(err => err)
    expect(e.info?.retryAfter).toBe(30)
  })

  it('is a network error when the stream ends before the answer', async () => {
    const e = await readFormatStream(ndjson([{ type: 'step', step: 'writing' }])).catch(err => err)
    expect(e.code).toBe('network')
  })

  it('accepts a plain JSON answer from a server that does not stream', async () => {
    const s = await readFormatStream(new Response(JSON.stringify({ id: 'fs2' }), { headers: { 'Content-Type': 'application/json' } }))
    expect(s).toMatchObject({ id: 'fs2' })
  })
})
