/**
 * Feature 005: costs and audio checks made before any call (spec FR-009). Pure, unit-tested.
 * Costs follow backend 004: 1 credit per started 1,000 words (at least one word per
 * 6 characters), 1 per started minute.
 */
import { AI_RULES, type SpeechPurpose } from '../types'

/** `characters` counts code points: long "words", or text without spaces, are billed by length (backend 008). */
/** Credits to hundredths and back, so sums of fractional credits stay exact (18.9, not 18.900000000000002). */
export const roundCredits = (n: number): number => Math.round(n * 100) / 100
/**
 * Feature 013: the server prices formatting from the model's tokens; this is only the mock's stand-in.
 * 1 credit per 1,000 words, charged per started 0.1 credit (100 words), at least 0.1. Very long "words"
 * count as one word per 6 characters.
 */
export function creditsForWords(words: number, characters: number): number {
  const billable = Math.max(words, Math.ceil(characters / AI_RULES.charactersPerWord))
  const stepWords = Math.round(AI_RULES.wordsPerCredit * AI_RULES.creditStep)
  return roundCredits(Math.max(1, Math.ceil(billable / stepWords)) * AI_RULES.creditStep)
}
export const creditsForSeconds = (seconds: number): number => Math.max(1, Math.ceil(seconds / AI_RULES.secondsPerCredit))

const VIDEO_OK = ['video/webm', 'video/mp4', 'video/quicktime']

/**
 * `audio/*` for text; captions may also send a video take (WebM, MP4, QuickTime), as the backend allows video only
 * for `purpose=captions`. Parameters (`;codecs=`) are ignored.
 */
export function isAllowedAudioType(mime: string, purpose: SpeechPurpose = 'text'): boolean {
  const base = mime.split(';')[0]!.trim().toLowerCase()
  return base.startsWith('audio/') || (purpose === 'captions' && VIDEO_OK.includes(base))
}

export type AudioProblem
  = | { reason: 'type' }
    | { reason: 'size'; maxMb: number }
    | { reason: 'length'; maxMinutes: number }
    | { reason: 'unknown_length' }
    | { reason: 'empty' }

/** Why this audio can't be transcribed, or null when it can. `seconds` null = the length couldn't be read. */
export function checkAudio(file: { type: string; size: number }, seconds: number | null, maxMinutes: number = AI_RULES.audioMaxMinutes, purpose: SpeechPurpose = 'text'): AudioProblem | null {
  if (!isAllowedAudioType(file.type || '', purpose)) return { reason: 'type' }
  if (file.size <= 0) return { reason: 'empty' }
  if (file.size > AI_RULES.audioMaxBytes) return { reason: 'size', maxMb: Math.round(AI_RULES.audioMaxBytes / 1024 / 1024) }
  if (seconds === null || !Number.isFinite(seconds)) return { reason: 'unknown_length' }
  if (seconds <= 0) return { reason: 'empty' }
  if (seconds > maxMinutes * 60) return { reason: 'length', maxMinutes }
  return null
}

/** Device length rounded up to whole seconds, as the contract asks (device-flows §1). */
export const declaredSeconds = (seconds: number): number => Math.max(1, Math.ceil(seconds - 1e-6))

/** `m:ss` (or `h:mm:ss`) for a length in seconds. */
export function clockLabel(seconds: number): string {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const r = String(s % 60).padStart(2, '0')
  return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`
}
