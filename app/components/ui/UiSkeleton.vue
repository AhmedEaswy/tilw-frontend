<script setup lang="ts">
/**
 * One placeholder shape (a line, a block, a dot). Pages build content-shaped loading states out of these, usually
 * through SkeletonRows / SkeletonCard inside a SkeletonRegion (which carries aria-busy and the one "Loading…" text).
 *
 * - `tone`: `paper` on the light surfaces (default), `stage` on the dark stage cards (plan card, last opened, reader).
 * - `inline`: sits in a line of text (inline-block, centred on the line) instead of filling its row.
 * - `h` / `w` / `r`: an empty string leaves that size to the class it is given (e.g. one that changes at a breakpoint).
 * The shimmer stops under `prefers-reduced-motion`; both tones follow the theme tokens.
 */
withDefaults(defineProps<{ h?: string; w?: string; r?: string; tone?: 'paper' | 'stage'; inline?: boolean }>(), {
  h: '16px',
  w: '100%',
  r: '6px',
  tone: 'paper',
  inline: false,
})
</script>

<template>
  <span
    class="ui-skel"
    :class="[`ui-skel--${tone}`, { 'ui-skel--inline': inline }]"
    :style="{ blockSize: h || undefined, inlineSize: w || undefined, borderRadius: r || undefined }"
    aria-hidden="true"
  />
</template>
