<script setup lang="ts">
/**
 * Picture of a take: the first video frame (6:74 "Video take") or the stage waveform for audio
 * ("Audio overview"). Falls back to the camera glyph while the poster is being made.
 */
import type { TakeMeta } from '~/services/takes'

const props = defineProps<{ take: TakeMeta; bars?: number }>()
const poster = useTakePoster(() => props.take)
const wave = computed(() => waveBars(props.take.id, props.bars ?? 32))
</script>

<template>
  <div class="take-cover" :class="`take-cover--${take.kind}`" aria-hidden="true">
    <img v-if="take.kind === 'video' && poster" class="take-cover__img" :src="poster" alt="">
    <UiGlyph v-else-if="take.kind === 'video'" name="video" :size="36" />
    <div v-else class="take-cover__wave"><i v-for="(h, i) in wave" :key="i" class="take-cover__bar" :style="{ blockSize: `${Math.round(h * 112)}px` }" /></div>
  </div>
</template>
