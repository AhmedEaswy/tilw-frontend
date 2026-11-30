<script setup lang="ts">
/**
 * Loading shape of the rehearsal monitor (ReaderSurface): the same housing and glass, the position row (paragraph
 * count and progress bars) and a few lines of text with the reading band on the middle one. It fills the stage like
 * the real monitor and follows its phone sizes. aria-hidden: the page's SkeletonRegion carries the busy state.
 */
import UiSkeleton from '~/components/ui/UiSkeleton.vue'

const LINES = ['72%', '84%', '64%', '88%', '58%']
</script>

<template>
  <div class="reader-skeleton" aria-hidden="true" data-skeleton-card>
    <div class="reader-skeleton__row">
      <UiSkeleton tone="stage" h="16px" w="110px" r="4px" />
      <span class="reader-skeleton__bars"><i v-for="i in 8" :key="i" :class="{ 'is-now': i === 1 }" /></span>
    </div>
    <div class="ui-glass ui-glass--framed ui-glass--clip reader-skeleton__glass">
      <div class="reader-skeleton__column">
        <span v-for="(w, i) in LINES" :key="i" class="reader-skeleton__line" :class="{ 'is-now': i === 1 }">
          <UiSkeleton tone="stage" h="" :w="w" r="8px" />
        </span>
      </div>
    </div>
  </div>
</template>
