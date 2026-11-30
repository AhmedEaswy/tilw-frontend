<script setup lang="ts">
/**
 * Official horizontal signature (Figma 12:60). Light surface artwork from the app header (6:18);
 * the stage variant (ivory wordmark) is used on dark surfaces. Logo order is the same in both directions.
 */
const props = withDefaults(defineProps<{ width?: number; surface?: 'light' | 'stage' }>(), { width: 143, surface: 'light' })
const src = computed(() =>
  props.surface === 'stage'
    ? { s: '/assets/logo-symbol-stage.svg', t: '/assets/logo-tilw-stage.svg', p: '/assets/logo-prompter-stage.svg' }
    : { s: '/brand/sig-symbol.svg', t: '/brand/sig-tilw.svg', p: '/brand/sig-prompter.svg' },
)
</script>

<template>
  <span class="brand-sig" :class="`brand-sig--${surface}`" :style="{ inlineSize: `${width}px` }" role="img" aria-label="tilwprompter">
    <img class="brand-sig__part brand-sig__symbol" :src="src.s" alt="" width="23" height="21">
    <img class="brand-sig__part brand-sig__tilw" :src="src.t" alt="" width="33" height="13">
    <img class="brand-sig__part brand-sig__prompter" :src="src.p" alt="" width="78" height="16">
  </span>
</template>
