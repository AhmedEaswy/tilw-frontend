<script setup lang="ts">
/** Feature 010: a score as five small stars, read-only, with the number for screen readers. */
import { RATING_SCORES } from '~/services/types'

defineProps<{ score: number }>()
const { t } = useI18n()
</script>

<template>
  <span class="adm-rstars" role="img" :aria-label="t('admin.feedback.starsLabel', { n: score })">
    <svg v-for="n in RATING_SCORES" :key="n" class="adm-rstars__star" :class="{ 'is-on': n <= score }" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3.2l2.7 5.5 6 .9-4.35 4.25 1 6L12 17l-5.35 2.85 1-6L3.3 9.6l6-.9z" stroke-width="1.8" stroke-linejoin="round" />
    </svg>
  </span>
</template>
