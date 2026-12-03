<script setup lang="ts">
/**
 * Feature 005, US2 + US4 (A6 `296:380`, states `296:532`, phone `297:504`): Settings → AI & credits. Balance,
 * this month's entries, the negative-balance banner, and the own text key (only while own keys are on).
 */
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'app' })
const { t } = useI18n()
useHead({ title: () => `${t('ai.credits.title')} · tilwprompter` })
const ai = useAiStore()
const plan = usePlanStore()
const { copyFor } = useAiText()
const ownKeys = useOwnKeys()
// Fetched again on every visit (staleTime 0); the store keeps the answer the cards read.
const load = useResource({ key: qk.ai.credits, load: () => ai.loadCredits(), staleTime: 0 })
// Retry shows the skeleton again, as the banner only stands for a finished, failed load.
const failed = computed(() => !!load.error.value && !load.loading.value)
onMounted(() => {
  if (!plan.my) void plan.load()
})
const negative = computed(() => (ai.credits ? copyFor('negative', { balance: ai.credits.balance }) : null))
</script>

<template>
  <div class="ai-settings">
    <NuxtLink to="/app/settings" class="ai-settings__back">{{ t('settings.backToSettings') }}</NuxtLink>
    <h1 class="ai-settings__title">{{ t('ai.credits.title') }}</h1>
    <p class="ui-lede ai-settings__lede">{{ t('ai.credits.lede') }}</p>

    <UiErrorBanner v-if="failed && !ai.credits" :error="load.error.value" @retry="load.reload" />
    <!-- Loading: balance card beside the own-key card, then this month's entries. -->
    <SkeletonRegion v-else-if="!ai.credits" class="ai-settings__wait" data-testid="credits-skeleton">
      <div class="ai-settings__grid" aria-hidden="true">
        <SkeletonCard kicker title="53px" title-w="34%" :lines="0" :pairs="3" padding="24px 28px" gap="12px">
          <UiSkeleton h="12px" w="80%" r="4px" />
        </SkeletonCard>
        <SkeletonCard v-if="ownKeys" title="28px" title-w="50%" :lines="2" line-h="14px" :actions="1" actions-layout="stack" padding="24px 28px" gap="12px">
          <UiSkeleton h="48px" r="10px" />
        </SkeletonCard>
      </div>
      <UiSkeleton class="ai-settings__h2-skel" h="30px" w="180px" />
      <SkeletonRows variant="divided" :count="3" height="68px" title-h="17px" trail="amount" />
    </SkeletonRegion>

    <template v-else>
      <AiMessage v-if="ai.credits.balance < 0 && negative" :title="negative.title" :text="negative.text" data-testid="credits-negative" />
      <div class="ai-settings__grid">
        <CreditsCard :credits="ai.credits" />
        <OwnKeyCard v-if="ownKeys" />
      </div>
      <h2 class="ai-settings__month">{{ t('ai.credits.month') }}</h2>
      <CreditEntries :entries="ai.credits.entries" />
    </template>
  </div>
</template>
