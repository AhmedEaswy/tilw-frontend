// Small DOM helpers shared by the landing scripts.

/**
 * The element with this id. The landing markup always has it once a script has passed its own guard, so the result
 * is typed as present; a script that may run without its section checks for it first.
 */
export function byId<T extends Element = HTMLElement>(id: string): T {
  return document.getElementById(id) as unknown as T
}

/** Whether the visitor asked for less motion. Read once when a script starts, as the original scripts did. */
export function prefersReducedMotion(): boolean {
  return matchMedia('(prefers-reduced-motion: reduce)').matches
}

/** Resolves after `ms` milliseconds. */
export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms))

/** Ease-in-out (quadratic) for a progress value from 0 to 1. */
export function easeInOut(k: number): number {
  return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2
}
