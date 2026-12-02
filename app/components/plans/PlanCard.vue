<script setup lang="ts">
/**
 * The person's plan in the settings account-card style (R2-1 `252:179`, from 6:65): plan name, period and end date,
 * and the way to Pro (Upgrade on Free, Renew on Pro).
 */
import type { MyPlan } from '~/services/types'

const props = defineProps<{ my: MyPlan }>()
const emit = defineEmits<{ upgrade: [] }>()
const { t, locale } = useI18n()

const pro = computed(() => props.my.plan.key !== 'free')
// Hidden while no paid plan is on sale (the admin disabled Pro).
const upgrade = useUpgrade()
const periodText = computed(() => {
  const { period, endsAt, renewsAfter } = props.my
  if (!pro.value) return t('plan.freeForever')
  const p = period ? t(`plan.period.${period}`) : ''
  const end = endsAt ? t('plan.until', { date: formatDay(endsAt, locale.value) }) : ''
  const renew = renewsAfter ? ` · ${t('plan.renewQueued', { date: formatDay(renewsAfter, locale.value) })}` : ''
  return [p, end].filter(Boolean).join(' · ') + renew
})
</script>

<template>
  <section class="plan-card" :aria-label="t('plan.yourPlan')">
    <p class="ui-kicker ui-kicker--stage plan-card__kicker">{{ t('plan.yourPlan') }}</p>
    <p class="plan-card__name">{{ pro ? t('plan.proName') : t('plan.freeName') }}</p>
    <p class="plan-card__period">{{ periodText }}</p>
    <div v-if="upgrade.available.value || $slots.default" class="plan-card__actions">
      <UiButton v-if="upgrade.available.value" tone="cue" class="plan-card__go" @click="emit('upgrade')">{{ pro ? t('upgrade.renew') : t('upgrade.cta') }}</UiButton>
      <!-- Extra actions from the page, e.g. the settings page's link to the full plan. -->
      <slot />
    </div>
  </section>
</template>
