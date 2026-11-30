/**
 * Find in the script editor: matches of the query in the body, and stepping through them (wrapping at both ends)
 * selects each one in the canvas.
 */

/** The match after stepping from `active` (pure; wraps both ways). */
export function stepMatch(active: number, step: 1 | -1, count: number): number {
  return (active + step + count) % count
}

export function useEditorSearch(body: () => string, select: (start: number, end: number) => void) {
  const query = ref('')
  const active = ref(0)
  const matches = computed(() => findAll(body(), query.value))
  watch(query, () => (active.value = 0))
  function go(step: 1 | -1) {
    const n = matches.value.length
    if (!n) return
    active.value = stepMatch(active.value, step, n)
    const m = matches.value[active.value]!
    select(m.start, m.end)
  }
  return { query, active, matches, go }
}
