<script setup lang="ts">
/**
 * Loading shape of the editor (6:19 / 6:21): the canvas (title over a hairline, paragraphs of body text, the word
 * count footer) beside the writing tools (the dark session box, the two buttons, the tools list), on the same grid and
 * breakpoints as scripts/[id]/index.vue. On a narrow screen the tools drop under the canvas, and on a phone only their
 * list stays, as in the real page. aria-hidden: the page's SkeletonRegion carries the busy state.
 */
import UiSkeleton from '~/components/ui/UiSkeleton.vue'

// Paragraph shapes: line widths per paragraph, the last line of each shorter.
const PARAS = [['96%', '91%', '58%'], ['94%', '88%', '93%', '41%'], ['90%', '67%']]
</script>

<template>
  <div class="editor-skeleton" aria-hidden="true">
    <div class="editor-skeleton__canvas" data-skeleton-card>
      <div class="editor-skeleton__title"><UiSkeleton h="44px" w="52%" r="8px" /></div>
      <div class="editor-skeleton__sheet">
        <div v-for="(p, i) in PARAS" :key="i" class="editor-skeleton__para">
          <UiSkeleton v-for="(w, k) in p" :key="k" class="editor-skeleton__line" :w="w" r="5px" />
        </div>
      </div>
      <div class="editor-skeleton__count"><UiSkeleton h="13px" w="128px" r="4px" /></div>
    </div>

    <div class="editor-skeleton__tools" data-skeleton-card>
      <div class="editor-skeleton__session">
        <UiSkeleton tone="stage" h="25px" w="46%" />
        <span class="editor-skeleton__dur"><UiSkeleton h="16px" w="60%" r="4px" /></span>
      </div>
      <div class="ui-actions ui-actions--stack editor-skeleton__acts">
        <UiSkeleton h="48px" r="12px" />
        <UiSkeleton h="48px" r="12px" />
      </div>
      <hr class="editor-skeleton__rule">
      <UiSkeleton class="editor-skeleton__h3" h="22px" w="40%" />
      <ul class="editor-skeleton__list">
        <li v-for="w in ['62%', '48%', '56%', '44%', '52%', '38%']" :key="w" class="editor-skeleton__item">
          <UiSkeleton h="18px" w="18px" r="4px" /><UiSkeleton h="16px" :w="w" r="4px" />
        </li>
      </ul>
    </div>
  </div>
</template>
