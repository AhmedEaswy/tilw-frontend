<script setup lang="ts">
/**
 * The recordings list while this browser's takes load: phone (6:103) the feature card for the newest take, then the
 * list of the others; desktop (6:74) one group per script — the newest take's card, its status line, an older take.
 */
defineProps<{ phone: boolean; scriptId?: string }>()
</script>

<template>
  <SkeletonRegion v-if="phone" data-testid="recordings-skeleton">
    <div class="rec-list__feature" aria-hidden="true">
      <UiSkeleton class="rec-list__feature-cover" tone="stage" h="214px" r="0" />
      <span class="rec-list__feature-text">
        <UiSkeleton tone="stage" h="28px" w="80%" />
        <UiSkeleton tone="stage" h="14px" w="64%" r="4px" />
        <UiSkeleton class="rec-list__feature-btn-skel" tone="stage" h="48px" r="12px" />
      </span>
    </div>
    <div class="rec-list__all" aria-hidden="true"><UiSkeleton h="30px" w="40%" /></div>
    <SkeletonRows :count="3" height="76px" gap="14px" lead="square" lead-size="46px" class="rec-list__rows-skel" />
  </SkeletonRegion>

  <SkeletonRegion v-else class="rec-list__grid" data-testid="recordings-skeleton">
    <section v-for="i in (scriptId ? 1 : 2)" :key="i" class="rec-list__group" aria-hidden="true">
      <SkeletonCard media="212px" padding="21px 21px 22px" radius="13px" title="35px" :title-w="i === 1 ? '62%' : '48%'" :lines="0">
        <UiSkeleton h="20px" w="46%" r="4px" />
        <span class="rec-list__card-foot-skel"><UiSkeleton h="18px" w="42%" r="4px" /></span>
      </SkeletonCard>
      <SkeletonRows class="rec-list__older-skel" :count="1" height="76px" />
    </section>
  </SkeletonRegion>
</template>
