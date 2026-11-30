<script setup lang="ts">
/** Temporary stand-in for routes whose screens are scheduled in later task phases. */
defineProps<{ title: string; task: string }>()
const { t } = useI18n()
</script>

<template>
  <section class="screen-placeholder">
    <h1 class="screen-placeholder__title">{{ title }}</h1>
    <UiBanner tone="info">{{ t('placeholder.text') }} <span class="ltr num">({{ task }})</span></UiBanner>
  </section>
</template>
