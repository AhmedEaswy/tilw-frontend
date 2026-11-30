/**
 * Release 2 (R2-6): the plan's take length in the recording studio. Start waits until the plan is read (or the read
 * failed: then the last known limit applies). The texts name the limit, and Pro's longer one on a free plan.
 */
export function useTakeLimit() {
  const { t, locale } = useI18n()
  const plan = usePlanStore()

  const limitMs = computed(() => recordLimitMs(plan.knownLimit('takes.max_minutes')))
  const limitMinutes = computed(() => Math.round(limitMs.value / 60_000))
  const proMinutes = computed(() => {
    const v = plan.plans.find(p => p.key === 'pro')?.limits.find(l => l.key === 'takes.max_minutes')?.value
    return typeof v === 'number' ? v : null
  })
  const minutesText = (n: number) => `${n} ${unitFor(n, 'minute', locale.value)}`
  const takeLimitText = computed(() => {
    if (!Number.isFinite(limitMs.value)) return t('studio.takeNoLimit')
    const base = t('studio.takeLimitN', { time: minutesText(limitMinutes.value) })
    return !plan.isPro && proMinutes.value && proMinutes.value > limitMinutes.value
      ? `${base} · ${t('studio.takeLimitPro', { n: proMinutes.value })}`
      : base
  })
  const lowStorageText = computed(() => Number.isFinite(limitMs.value)
    ? t('studio.lowStorage', { time: minutesText(limitMinutes.value) })
    : t('studio.lowStorageNoLimit'))

  return { plan, limitMs, minutesText, takeLimitText, lowStorageText }
}
