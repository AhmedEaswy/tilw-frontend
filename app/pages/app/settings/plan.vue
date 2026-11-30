<script setup lang="ts">
/**
 * Plan & usage (R2-1 `252:179` Free, R2-5 `252:297` request pending, `252:381` Pro ending soon). Plan card in the
 * account-card style, the pending request, and one row per limit the app knows (unknown kinds stay hidden). Feature
 * 005: AI credits, own keys and the audio length are real limits, with a link to AI & credits. `?upgrade=1` opens the upgrade sheet (landing CTA, US4).
 */
import { KNOWN_LIMITS } from '~/utils/limits'

definePageMeta({ layout: 'app' })
const { t } = useI18n()
useHead({ title: () => `${t('plan.title')} · tilwprompter` })
const plan = usePlanStore()
const upgrade = useUpgrade()
const errorText = useErrorText()
const route = useRoute()
const router = useRouter()

onMounted(async () => {
  void plan.load()
  if (route.query.upgrade === '1') {
    upgrade.open()
    await router.replace({ query: { ...route.query, upgrade: undefined } })
  }
})

const meterWidths = KNOWN_LIMITS.map((_, i) => ['34%', '26%', '41%', '30%', '37%'][i % 5]!)
const rows = computed(() => {
  const limits = plan.my?.limits ?? []
  return KNOWN_LIMITS.map(k => limits.find(l => l.key === k)).filter(l => !!l)
})
</script>

<template>
  <div class="plan-page">
    <NuxtLink to="/app/settings" class="plan-page__back">{{ t('settings.backToSettings') }}</NuxtLink>
    <h1 class="plan-page__title">{{ t('plan.title') }}</h1>

    <!-- Loading: plan card + why block, then the usage heading and one meter row per known limit. -->
    <SkeletonRegion v-if="!plan.my && (plan.loading || !plan.error)" data-testid="plan-skeleton">
      <PlanOverviewSkeleton class="plan-page__grid" />
      <div class="plan-page__usage" aria-hidden="true"><UiSkeleton h="28px" w="160px" /></div>
      <div class="plan-page__rows" aria-hidden="true">
        <div v-for="(w, i) in meterWidths" :key="i" class="plan-page__meter-skel">
          <span class="plan-page__meter-top"><UiSkeleton h="20px" :w="w" r="4px" /><UiSkeleton h="16px" w="72px" r="4px" /></span>
          <UiSkeleton h="6px" r="3px" />
        </div>
      </div>
    </SkeletonRegion>

    <UiBanner v-else-if="!plan.my" tone="error" class="plan-page__msg">
      {{ errorText(plan.error) }}
      <template #action><UiButton size="sm" tone="secondary" @click="plan.load()">{{ t('common.retry') }}</UiButton></template>
    </UiBanner>

    <template v-else>
      <ProEndingBanner class="plan-page__msg" />
      <PlanOverview class="plan-page__grid" :my="plan.my" @upgrade="upgrade.open()" />

      <h2 class="plan-page__usage">{{ t('plan.usage') }}</h2>
      <div class="plan-page__rows">
        <UsageMeter v-for="l in rows" :key="l.key" :limit="l" />
      </div>
      <NuxtLink to="/app/settings/ai" class="plan-page__ai-link">{{ t('ai.credits.planLink') }}</NuxtLink>
    </template>
  </div>
</template>
