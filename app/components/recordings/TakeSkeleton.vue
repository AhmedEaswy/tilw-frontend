<script setup lang="ts">
/** Take review while loading: the review's own layout — title row, then the details column beside the player. Styles: pages/take.css. */
</script>

<template>
  <SkeletonRegion data-testid="take-skeleton">
    <div class="take-page__head" aria-hidden="true">
      <div class="take-page__head-skel">
        <UiSkeleton h="44px" w="min(360px, 70vw)" r="8px" />
        <UiSkeleton h="15px" w="120px" r="4px" />
      </div>
      <div class="take-page__head-links take-page__links-skel"><UiSkeleton h="16px" w="96px" r="4px" /><UiSkeleton h="16px" w="110px" r="4px" /></div>
    </div>
    <div class="take-page__grid" aria-hidden="true">
      <div class="take-page__side">
        <UiSkeleton class="take-page__h2-skel" h="30px" w="58%" />
        <div class="take-page__stats">
          <div class="take-page__stat"><UiSkeleton h="14px" w="60%" r="4px" /><UiSkeleton h="22px" w="44%" r="4px" /></div>
          <div class="take-page__stat"><UiSkeleton h="14px" w="52%" r="4px" /><UiSkeleton h="22px" w="70%" r="4px" /></div>
        </div>
        <UiSkeleton h="18px" w="46%" r="4px" />
        <UiSkeleton h="22px" w="54%" r="4px" />
        <span class="take-page__lede-skel"><UiSkeleton h="16px" w="92%" r="4px" /><UiSkeleton h="16px" w="64%" r="4px" /></span>
        <UiSkeleton v-for="i in 3" :key="i" h="48px" r="12px" />
      </div>
      <div class="take-page__main">
        <UiSkeleton class="take-page__player" h="" r="14px" />
        <UiSkeleton h="16px" w="90px" r="4px" />
        <div class="take-page__takes-skel"><UiSkeleton v-for="i in 3" :key="i" h="54px" w="150px" r="12px" /></div>
      </div>
    </div>
  </SkeletonRegion>
</template>
