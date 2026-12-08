<script setup lang="ts">
/**
 * The AI mark, from the logo: the ت's bowl, with its two dots turned into sparkles. Used where Tilw's AI does
 * something (format for reading). With `animate`, the sparkles twinkle in turn (still when motion is reduced).
 * Decorative: the control around it names the action. Styles: components/ai-mark.css.
 */
import { MARK_PATHS } from '~/utils/brandArt'

withDefaults(defineProps<{ size?: number; animate?: boolean }>(), { size: 20, animate: false })

/** A four-point sparkle centred on (cx, cy): concave sides, points `r` away. */
const sparkle = (cx: number, cy: number, r: number) =>
  `M${cx} ${cy - r}Q${cx} ${cy} ${cx + r} ${cy}Q${cx} ${cy} ${cx} ${cy + r}Q${cx} ${cy} ${cx - r} ${cy}Q${cx} ${cy} ${cx} ${cy - r}Z`

// The logo's dots sit at (8.79, 2.26) and (14.94, 2.26); the sparkles take their place, the second a little larger.
const SPARKLES = [sparkle(8.79, 2.6, 3.1), sparkle(15.2, 1.9, 3.9)]
</script>

<template>
  <svg class="ai-mark" :class="{ 'ai-mark--animate': animate }" :width="size" :height="size" viewBox="0 -2.4 23.1466 23.8" aria-hidden="true" focusable="false">
    <path :d="MARK_PATHS[2]" />
    <path v-for="(d, i) in SPARKLES" :key="i" class="ai-mark__spark" :d="d" />
  </svg>
</template>
