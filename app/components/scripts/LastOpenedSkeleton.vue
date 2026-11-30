<script setup lang="ts">
/**
 * Loading shape of LastOpenedCard: the same stage card, photo, kicker + title, the monitor box (two lines and the
 * paragraph bars) and the two buttons, with the same phone layout (photo beside the title, one button in the monitor).
 * aria-hidden: the page's SkeletonRegion carries the busy state.
 */
import UiSkeleton from '~/components/ui/UiSkeleton.vue'
</script>

<template>
  <div class="ui-card ui-card--stage lo-skel" aria-hidden="true" data-skeleton-card>
    <UiSkeleton class="lo-skel__photo" tone="stage" h="166px" r="9px" />
    <div class="lo-skel__head">
      <UiSkeleton tone="stage" h="15px" w="34%" r="4px" />
      <UiSkeleton class="lo-skel__title" tone="stage" h="40px" w="66%" r="8px" />
    </div>
    <div class="lo-skel__monitor">
      <UiSkeleton tone="stage" h="18px" w="94%" r="4px" />
      <UiSkeleton tone="stage" h="18px" w="62%" r="4px" />
      <div class="lo-skel__pos">
        <UiSkeleton tone="stage" h="12px" w="28%" r="4px" />
        <span class="lo-skel__bars"><i v-for="i in 6" :key="i" /></span>
      </div>
      <UiSkeleton class="lo-skel__rehearse-phone" tone="stage" h="48px" w="120px" r="12px" />
    </div>
    <div class="ui-actions ui-actions--stack lo-skel__actions">
      <UiSkeleton tone="stage" h="48px" r="12px" />
      <UiSkeleton tone="stage" h="48px" r="12px" />
    </div>
  </div>
</template>
