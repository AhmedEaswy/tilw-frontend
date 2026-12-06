<script setup lang="ts">
/**
 * Feature 010: five stars as a native radio group (research R6). The radios are visually hidden and the stars are
 * their labels, so arrow keys, the reading order and RTL mirroring come from the browser. Hovering previews the fill.
 */
import { RATING_SCORES, type RatingScore } from '~/services/types'

const model = defineModel<RatingScore | null>({ required: true })
defineProps<{ disabled?: boolean }>()
const { t } = useI18n()
const name = useId()
const hover = ref<RatingScore | null>(null)
const shown = computed(() => hover.value ?? model.value ?? 0)
</script>

<template>
  <div class="rating-stars" role="radiogroup" :aria-label="t('rating.starsLabel')" @mouseleave="hover = null">
    <label
      v-for="n in RATING_SCORES"
      :key="n"
      class="rating-stars__star"
      :class="{ 'is-on': n <= shown }"
      @mouseenter="!disabled && (hover = n)"
    >
      <input
        v-model="model"
        class="sr-only"
        type="radio"
        :name="name"
        :value="n"
        :disabled="disabled"
        :aria-label="t('rating.starLabel', { n, word: t(`rating.scores.${n}`) })"
        :data-testid="`rating-star-${n}`"
      >
      <svg width="30" height="30" viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1 6L12 17l-5.35 2.85 1-6L3.3 9.6l6-.9z" stroke-width="1.5" stroke-linejoin="round" />
      </svg>
    </label>
  </div>
</template>
