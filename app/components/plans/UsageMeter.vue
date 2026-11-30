<script setup lang="ts">
/**
 * One limit row on Plan & usage (R2-1 `252:179`, local "R2 / Usage meter"): label, value and, for counted limits,
 * a meter that turns to the warning colour at 80 % and above. `role="meter"` carries the value as text.
 */
import type { LimitValue } from '~/services/types'
import { usageRatio, WARN_AT } from '~/utils/limits'

const props = defineProps<{ limit: LimitValue; muted?: boolean }>()
const { t, te, locale } = useI18n()

const label = computed(() => (te(`limits.labels.${props.limit.key}`) ? t(`limits.labels.${props.limit.key}`) : props.limit.label))
const ratio = computed(() => usageRatio(props.limit.value, props.limit.usage))
const warn = computed(() => ratio.value !== null && ratio.value >= WARN_AT)

const valueText = computed(() => {
  const { type, value, usage, key } = props.limit
  if (props.muted) return t('limits.soon')
  if (type === 'bool') return value ? t('limits.included') : t('limits.notIncluded')
  if (type === 'list') return Array.isArray(value) && value.length ? value.map(v => (te(`limits.providers.${v}`) ? t(`limits.providers.${v}`) : v)).join('، ') : t('limits.notIncluded')
  if (value === null) return typeof usage === 'number' ? t('limits.usedOfUnlimited', { n: usage }) : t('limits.unlimited')
  const n = value as number
  if (key === 'takes.max_minutes' || key === 'ai.audio_max_minutes') return `${n} ${unitFor(n, 'minute', locale.value)}`
  if (key === 'ai.credits_monthly') return t('ai.credits.perMonth', { n })
  if (key === 'history.days') return t('limits.days', { n })
  if (typeof usage === 'number') return t('limits.usedOf', { n: usage, max: n })
  return String(n)
})
</script>

<template>
  <div class="ui-meter usage-meter" :class="{ 'usage-meter--muted': muted, 'usage-meter--warn': warn }">
    <div class="ui-meter__head usage-meter__head">
      <span class="usage-meter__label">{{ label }}</span>
      <span class="usage-meter__value">{{ valueText }}</span>
    </div>
    <div
      v-if="ratio !== null && !muted"
      class="ui-meter__bar"
      role="meter"
      :aria-label="label"
      aria-valuemin="0"
      :aria-valuemax="Number(limit.value)"
      :aria-valuenow="limit.usage ?? 0"
      :aria-valuetext="valueText"
    >
      <span class="ui-meter__fill" :class="{ 'ui-meter__fill--primary': warn }" :style="{ inlineSize: `${Math.max(2, ratio * 100)}%` }" />
    </div>
  </div>
</template>
