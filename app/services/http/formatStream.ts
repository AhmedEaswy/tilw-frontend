/**
 * Reads the streamed format answer (backend FormatController::streamed): one JSON line per step, then the usual 201
 * body or the usual error envelope. Errors become the same PortError the plain request would throw.
 */
import { FORMAT_STEPS, PortError, type FormatProgress, type FormatStep, type FormatSuggestion } from '../types'
import { toPortError } from './client'

type Line
  = | { type: 'step'; step: string; parts?: number; try?: number; of?: number; switched?: boolean }
    | { type: 'result'; status: number; body: FormatSuggestion }
    | { type: 'error'; status: number; body: unknown; retryAfter?: string | null }

export async function readFormatStream(res: Response, onStep?: (p: FormatProgress) => void): Promise<FormatSuggestion> {
  // A server or proxy that ignored the stream request answered plain JSON: that is the result itself.
  if (!res.headers.get('Content-Type')?.includes('application/x-ndjson') || !res.body) {
    try {
      return (await res.json()) as FormatSuggestion
    } catch {
      throw new PortError('unknown')
    }
  }
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader()
  let buffer = ''
  const handle = async (raw: string): Promise<FormatSuggestion | undefined> => {
    if (!raw.trim()) return
    let line: Line
    try {
      line = JSON.parse(raw) as Line
    } catch {
      return
    }
    if (line.type === 'step') {
      if ((FORMAT_STEPS as readonly string[]).includes(line.step)) onStep?.({
        step: line.step as FormatStep,
        ...(typeof line.parts === 'number' ? { parts: line.parts } : {}),
        ...(typeof line.try === 'number' && typeof line.of === 'number' ? { try: line.try, of: line.of } : {}),
        ...(typeof line.switched === 'boolean' ? { switched: line.switched } : {}),
      })
      return
    }
    if (line.type === 'result') return line.body
    if (line.type === 'error') {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' }
      if (line.retryAfter) headers['Retry-After'] = String(line.retryAfter)
      throw await toPortError(new Response(JSON.stringify(line.body ?? {}), { status: line.status || 500, headers }))
    }
  }
  try {
    for (;;) {
      const { value, done } = await reader.read()
      if (value) buffer += value
      let nl = buffer.indexOf('\n')
      while (nl >= 0) {
        const out = await handle(buffer.slice(0, nl))
        if (out) return out
        buffer = buffer.slice(nl + 1)
        nl = buffer.indexOf('\n')
      }
      if (done) break
    }
    const out = await handle(buffer)
    if (out) return out
  } catch (e) {
    if (e instanceof PortError) throw e
    throw new PortError('network')
  } finally {
    reader.releaseLock?.()
  }
  // The connection closed before the answer: the run may still finish on the server (the drawer reloads it).
  throw new PortError('network')
}
