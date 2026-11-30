<script setup lang="ts">
/** Feature 004, US5 (T048, Figma L8): Settings → Phone links. */
definePageMeta({ layout: 'app' })
const { t } = useI18n()
useHead({ title: () => `${t('link.history.pageTitle')} · tilwprompter` })
</script>

<template>
  <div class="phone-links">
    <NuxtLink to="/app/settings" class="phone-links__back">{{ t('settings.backToSettings') }}</NuxtLink>
    <h1 class="phone-links__title">{{ t('link.history.pageTitle') }}</h1>
    <LinkHistory />
  </div>
</template>
