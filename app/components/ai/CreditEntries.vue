<script setup lang="ts">
/**
 * This month's credit ledger, newest first (spec 005 US2). Each line says what it was (a charge names its
 * capability), when, its status, and the signed amount; a refund names its charge, a grant its end date.
 */
import type { CreditEntry } from '~/services/types'

const props = defineProps<{ entries: CreditEntry[] }>()
const { t } = useI18n()
const { dateTime } = useAiText()

const byId = computed(() => new Map(props.entries.map(e => [e.id, e])))

function title(e: CreditEntry) {
  const kind = t(`ai.credits.kind.${e.kind}`)
  const cap = e.capability ? t(`ai.credits.cap.${e.capability}`) : ''
  if (e.kind === 'charge' && cap) return cap
  return cap && e.kind !== 'monthly' ? `${kind} · ${cap}` : kind
}
function meta(e: CreditEntry) {
  const parts = [dateTime(e.createdAt)]
  if (e.status && e.kind !== 'refund') parts.push(t(`ai.credits.status.${e.status}`))
  const charge = e.refundOf ? byId.value.get(e.refundOf) : null
  if (charge) parts.push(t('ai.credits.refundOf', { when: dateTime(charge.createdAt) }))
  if (e.endsAt) parts.push(t('ai.credits.grantEnds', { date: dateTime(e.endsAt) }))
  return parts.join(' · ')
}
const amount = (e: CreditEntry) => (e.kind === 'own_key' ? t('ai.credits.noCredits') : e.amount > 0 ? `+${e.amount}` : String(e.amount))
</script>

<template>
  <ul class="credit-entries" data-testid="credit-entries">
    <li v-for="e in entries" :key="e.id" class="credit-entries__item">
      <span class="credit-entries__txt"><b class="credit-entries__title">{{ title(e) }}</b><small class="credit-entries__meta">{{ meta(e) }}</small></span>
      <span class="credit-entries__amt" :class="{ 'credit-entries__amt--plus': e.amount > 0, 'credit-entries__amt--zero': e.kind === 'own_key' }" dir="ltr">{{ amount(e) }}</span>
    </li>
    <li v-if="!entries.length" class="credit-entries__none"><UiEmptyLine motion="sleep" :text="t('ai.credits.none')" /></li>
  </ul>
</template>
