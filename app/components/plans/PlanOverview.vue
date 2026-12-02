<script setup lang="ts">
/**
 * The plan card beside either the pending upgrade request or what Pro adds / includes (R2-1 `252:179`, R2-5
 * `252:297`). Shared by the settings page (with a link to the full plan) and Plan & usage.
 */
import type { MyPlan } from '~/services/types'

const props = defineProps<{ my: MyPlan }>()
const emit = defineEmits<{ upgrade: [] }>()
const { t } = useI18n()
const pro = computed(() => props.my.plan.key !== 'free')
const upgrade = useUpgrade()
</script>

<template>
  <div class="plan-overview">
    <PlanCard :my="my" @upgrade="emit('upgrade')">
      <template v-if="$slots['card-actions']" #default><slot name="card-actions" /></template>
    </PlanCard>
    <RequestPanel v-if="my.pendingRequest" :request="my.pendingRequest" />
    <section v-else-if="pro || upgrade.available.value" class="plan-overview__why">
      <h2 class="plan-overview__why-title">{{ pro ? t('plan.proIncludes') : t('plan.whyPro') }}</h2>
      <ul class="plan-overview__why-list">
        <li v-for="k in (['minutes', 'scripts', 'sync', 'history'] as const)" :key="k">{{ t(`plan.proLines.${k}`) }}</li>
      </ul>
    </section>
  </div>
</template>
