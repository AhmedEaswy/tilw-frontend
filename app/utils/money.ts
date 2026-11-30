/**
 * Release 2 pricing helpers. The price, date and size formatters live in `utils/format.ts`.
 */

/** Yearly saving against twelve monthly payments, in whole percent (0 when none). */
export function yearlySaving(monthlyCents: number, yearlyCents: number): number {
  const full = monthlyCents * 12
  if (full <= 0 || yearlyCents >= full) return 0
  return Math.round(((full - yearlyCents) / full) * 100)
}
