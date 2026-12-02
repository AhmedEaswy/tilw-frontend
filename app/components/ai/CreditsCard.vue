<script setup lang="ts">
/** AI credits at a glance: balance, this month's plan credits, grants left, renewal date (spec 005 US2). */
import type { Credits } from '~/services/types'

const props = defineProps<{ credits: Credits }>()
const { t } = useI18n()
const { credits: n, renewDate } = useAiText()
const negative = computed(() => props.credits.balance < 0)
</script>

<template>
  <section class="credits-card" :aria-label="t('ai.credits.balance')" data-testid="credits-card">
    <span class="credits-card__label">{{ t('ai.credits.balance') }}</span>
    <b class="credits-card__big" :class="{ 'credits-card__big--neg': negative }" dir="ltr" data-testid="credits-balance">{{ n(credits.balance) }}</b>
    <dl class="credits-card__list">
      <div class="credits-card__row"><dt class="credits-card__term">{{ t('ai.credits.fromPlan') }}</dt><dd class="credits-card__value">{{ t('ai.credits.fromPlanValue', { left: credits.monthlyLeft, monthly: credits.monthly }) }}</dd></div>
      <div v-if="credits.granted" class="credits-card__row"><dt class="credits-card__term">{{ t('ai.credits.granted') }}</dt><dd class="credits-card__value">{{ credits.granted }}</dd></div>
      <div class="credits-card__row"><dt class="credits-card__term">{{ t('ai.credits.renews') }}</dt><dd class="credits-card__value">{{ renewDate }}</dd></div>
    </dl>
    <p class="credits-card__rule">{{ t('ai.credits.rule') }}</p>
  </section>
</template>
