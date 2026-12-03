<script setup lang="ts">
/**
 * The Pro plan's copper tag: the ت and "Pro", its end cut at the slant of the letter. Drawn left to right in both
 * languages, like the logo. Screen readers get the plan's full name.
 */
import { MARK_PATHS } from '~/utils/brandArt'

const { t } = useI18n()
</script>

<template>
  <span class="pro-tag" dir="ltr">
    <span class="sr-only">{{ t('plan.proName') }}</span>
    <svg class="pro-tag__mark" viewBox="0 0 23.1466 21.3007" aria-hidden="true"><path v-for="d in MARK_PATHS" :key="d" :d="d" /></svg>
    <span aria-hidden="true">Pro</span>
  </span>
</template>
