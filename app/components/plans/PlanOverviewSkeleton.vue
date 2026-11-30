<script setup lang="ts">
/**
 * Loading shape of PlanOverview: the dark plan card (kicker, plan name, period, the upgrade button) beside the
 * "why Pro" block (heading and four lines), on PlanOverview's grid and phone breakpoint.
 * aria-hidden: the page's SkeletonRegion carries the busy state.
 */
import SkeletonCard from '~/components/skeleton/SkeletonCard.vue'
</script>

<template>
  <div class="plan-overview-skeleton" aria-hidden="true">
    <SkeletonCard class="plan-overview-skeleton__plan" tone="stage" kicker title="44px" title-w="46%" :lines="1" line-h="17px" :actions="1" padding="27px 30px" gap="16px" />
    <SkeletonCard class="plan-overview-skeleton__why" title="26px" title-w="42%" :lines="4" padding="24px 27px" gap="14px" />
  </div>
</template>
