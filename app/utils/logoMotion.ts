/** The logo animations as data: which part moves, how, and when. LogoMotion.vue plays them. */
export type LogoMotionName = 'pen' | 'drop' | 'glass' | 'open' | 'voice' | 'blink' | 'load' | 'sleep' | 'talk'
export type LogoPart = 'all' | 'mark' | 'bowl' | 'dot1' | 'dot2' | 'pen' | 'word' | 'word-window' | 'letter'
export type DropFrom = 'top' | 'inside'

export interface LogoTrack {
  part: LogoPart
  keyframes: Keyframe[]
  timing: KeyframeAnimationOptions
  /** Milliseconds between one letter and the next. */
  stagger?: number
}

const EASE = 'cubic-bezier(0.2, 0, 0, 1)'
const BACK = 'cubic-bezier(0.3, 1.5, 0.5, 1)'
const moves = (...transforms: string[]): Keyframe[] => transforms.map(transform => ({ transform }))

/**
 * The bowl is written right to left, as the letter is, then the nib presses the right dot and the left one. The name
 * follows as if typed by hand: each letter's outline is drawn, then filled with ink.
 */
function pen(): LogoTrack[] {
  const press = [{ opacity: 0, transform: 'translateY(-3px) scale(1.7)' }, { opacity: 1, transform: 'scale(0.86)', offset: 0.6 }, { opacity: 1, transform: 'none' }]
  return [
    { part: 'pen', keyframes: [{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], timing: { duration: 950, easing: 'cubic-bezier(0.55, 0.05, 0.25, 1)' } },
    { part: 'dot2', keyframes: press, timing: { duration: 300, delay: 900 } },
    { part: 'dot1', keyframes: press, timing: { duration: 300, delay: 1070 } },
    { part: 'letter', keyframes: [
      { strokeDashoffset: 1, strokeOpacity: 1, fillOpacity: 0 },
      { strokeDashoffset: 0, strokeOpacity: 1, fillOpacity: 0, offset: 0.7 },
      { strokeDashoffset: 0, strokeOpacity: 0, fillOpacity: 1 },
    ], timing: { duration: 700, delay: 1250, easing: 'ease-in-out' }, stagger: 110 },
  ]
}

/** The dots arrive and the bowl gives a little under them. */
function drop(from: DropFrom): LogoTrack[] {
  const top = from === 'top'
  const dot = (turn: string, start: string): Keyframe[] => top
    ? [
        { opacity: 0, transform: `translateY(-16px) rotate(${turn})` },
        { opacity: 1, offset: 0.3 },
        { transform: 'translateY(1px)', offset: 0.6, easing: 'ease-out' },
        { transform: 'translateY(-1.8px)', offset: 0.8, easing: 'ease-in' },
        { opacity: 1, transform: 'none' },
      ]
    : [{ opacity: 0, transform: start }, { opacity: 1, offset: 0.25 }, { opacity: 1, transform: 'none' }]
  const easing = top ? 'cubic-bezier(0.5, 0, 0.9, 0.6)' : BACK
  return [
    { part: 'dot1', keyframes: dot('-90deg', 'translate(2px, 11px) scale(0.2)'), timing: { duration: 520, delay: 300, easing } },
    { part: 'dot2', keyframes: dot('90deg', 'translate(-3px, 11px) scale(0.2)'), timing: { duration: 520, delay: 450, easing } },
    { part: 'bowl', keyframes: moves('none', 'translateY(0.9px) scale(1.04, 0.94)', 'none'), timing: { duration: 360, delay: top ? 620 : 300, easing: 'ease-in-out' } },
  ]
}

/** Reversed, as on prompter glass, then the right way round. */
function glass(): LogoTrack[] {
  return [{
    part: 'all',
    keyframes: [{ transform: 'scaleX(-1)' }, { transform: 'scaleX(-1)', offset: 0.25, easing: 'cubic-bezier(0.6, 0, 0.2, 1)' }, { transform: 'scaleX(1)' }],
    timing: { duration: 1000, easing: 'linear' },
  }]
}

/** The mark stands alone in the middle, then the name comes out from behind it (signature only). */
function open(): LogoTrack[] {
  const timing = { duration: 750, delay: 450, easing: 'cubic-bezier(0.6, 0, 0.1, 1)' }
  return [
    { part: 'mark', keyframes: moves('translateX(59.7px)', 'none'), timing },
    { part: 'word-window', keyframes: moves('translateX(59.7px)', 'none'), timing },
    { part: 'word', keyframes: moves('translateX(-118px)', 'none'), timing },
  ]
}

/** The dots become eyes: look left, look right, blink. */
function blink(): LogoTrack[] {
  const eye = (x: number, y = 1) => `translateX(${x}px) scaleY(${y})`
  const eyes: Keyframe[] = [
    { transform: 'none' },
    { transform: eye(-1.8), offset: 0.16 }, { transform: eye(-1.8), offset: 0.34 },
    { transform: eye(1.8), offset: 0.5 }, { transform: eye(1.8), offset: 0.64 },
    { transform: eye(1.8, 0.1), offset: 0.7 }, { transform: eye(1.8), offset: 0.76 },
    { transform: 'none' },
  ]
  const timing = { duration: 1800, easing: 'ease-in-out' }
  return [{ part: 'dot1', keyframes: eyes, timing }, { part: 'dot2', keyframes: eyes, timing }]
}

/** Waiting: a stroke keeps travelling round the bowl, right to left, and the dots take turns. Runs until stopped. */
function load(): LogoTrack[] {
  const loop = { duration: 1500, iterations: Infinity }
  const pulse = [{ opacity: 1 }, { opacity: 0.25 }, { opacity: 1 }]
  return [
    { part: 'pen', keyframes: [{ strokeDashoffset: 0.45 }, { strokeDashoffset: -1 }], timing: { ...loop, easing: 'cubic-bezier(0.45, 0.1, 0.55, 0.9)' } },
    { part: 'dot2', keyframes: pulse, timing: { ...loop, easing: 'ease-in-out' } },
    { part: 'dot1', keyframes: pulse, timing: { ...loop, easing: 'ease-in-out', delay: -750 } },
  ]
}

/** Nothing here yet (an empty archive, a quiet month): eyes closed, the bowl breathing slowly. Runs until stopped. */
function sleep(): LogoTrack[] {
  const shut = { duration: 4000, iterations: Infinity }
  const closed = moves('scaleY(0.14)', 'scaleY(0.14)')
  return [
    { part: 'dot1', keyframes: closed, timing: shut },
    { part: 'dot2', keyframes: closed, timing: shut },
    { part: 'bowl', keyframes: moves('none', 'scale(1.03, 0.96)', 'none'), timing: { ...shut, easing: 'ease-in-out' } },
  ]
}

/** Speaking, as to a phone across the room: the dots bob, the left one a beat behind. Runs until stopped. */
function talk(): LogoTrack[] {
  const bob = moves('none', 'translateY(-2.4px)', 'translateY(-0.6px)', 'translateY(-1.6px)', 'none')
  const loop = { duration: 900, iterations: Infinity, easing: 'ease-in-out' }
  return [{ part: 'dot2', keyframes: bob, timing: loop }, { part: 'dot1', keyframes: bob, timing: { ...loop, delay: 120 } }]
}

/** The tracks of one animation. `voice` has none: the microphone level moves the dots (dotLift). */
export function logoTracks(name: LogoMotionName, from: DropFrom = 'top'): LogoTrack[] {
  const tracks = { pen, drop: () => drop(from), glass, open, blink, load, sleep, talk, voice: () => [] }[name]()
  return tracks.map(t => ({ ...t, timing: { easing: EASE, fill: 'backwards', ...t.timing } }))
}

/** How far up a dot sits (logo units) for a microphone level of 0..1; quiet speech still shows. */
export function dotLift(level: number): number {
  const heard = Math.min(1, Math.max(0, level || 0))
  return Math.round(Math.sqrt(heard) * 32) / 10
}
