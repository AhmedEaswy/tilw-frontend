/** What the logo watching a password needs to know (LogoPeek.vue), worked out from the password fields around it. */
export interface PeekField {
  /** The password is visible. */
  shown: boolean
  focused: boolean
  length: number
}

export interface PeekState {
  /** Some password on the screen is visible: the eyes shut. */
  shown: boolean
  /** A password field has focus: the eyes look down at it. */
  focused: boolean
  /** How far along the focused field the typing has got, 0..1. */
  progress: number
}

/** Characters it takes for the eyes to reach the end of the field. */
const FULL_LENGTH = 16

export function peekState(fields: Iterable<PeekField>): PeekState {
  let shown = false
  let focused = false
  let length = 0
  for (const field of fields) {
    shown ||= field.shown
    if (field.focused) {
      focused = true
      length = field.length
    }
  }
  return { shown, focused, progress: Math.min(1, length / FULL_LENGTH) }
}

/**
 * Where the eyes look, in logo units. Passwords are typed left to right whatever the page's direction, so the eyes
 * move from the left of the field to the right as it fills. Shut eyes look straight ahead.
 */
export function peekGaze(state: PeekState): { x: number; y: number } {
  if (state.shown || !state.focused) return { x: 0, y: 0 }
  return { x: Math.round((-1.5 + 3 * state.progress) * 100) / 100, y: 1.1 }
}

/** The eyes while the password is visible (CSS: .logo-peek--shut). */
export const PEEK_SHUT = 'translateY(0.9px) scaleY(0.13)'

/** One eye opens a little, glances at the field, and snaps shut. */
export const PEEK_SNEAK: Keyframe[] = [
  { transform: PEEK_SHUT },
  { transform: 'translate(0.5px, 0.5px) scaleY(0.62)', offset: 0.16, easing: 'ease-out' },
  { transform: 'translate(0.9px, 0.5px) scaleY(0.62)', offset: 0.6, easing: 'ease-in' },
  { transform: PEEK_SHUT },
]

export const PEEK_BLINK: Keyframe[] = [{ transform: 'none' }, { transform: 'scaleY(0.12)' }, { transform: 'none' }]
