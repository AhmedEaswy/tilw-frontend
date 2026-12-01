<script setup lang="ts">
/**
 * The recordings list while this browser's takes load: one group per script (the newest take's card, its status line,
 * then a row of take chips), on desktop and phones alike.
 */
defineProps<{ scriptId?: string }>()
</script>

<template>
  <SkeletonRegion class="rec-list__grid" data-testid="recordings-skeleton">
    <section v-for="i in (scriptId ? 1 : 2)" :key="i" class="rec-list__group" aria-hidden="true">
      <SkeletonCard media="180px" padding="21px 21px 22px" radius="13px" title="30px" :title-w="i === 1 ? '62%' : '48%'" :lines="0">
        <UiSkeleton h="20px" w="46%" r="4px" />
        <span class="rec-list__card-foot-skel"><UiSkeleton h="18px" w="42%" r="4px" /></span>
      </SkeletonCard>
      <span class="rec-list__chips-skel"><UiSkeleton v-for="c in 2" :key="c" h="54px" w="150px" r="12px" /></span>
    </section>
  </SkeletonRegion>
</template>
