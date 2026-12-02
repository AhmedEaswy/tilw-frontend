<script setup lang="ts">
const prefs = usePrefsStore()
onMounted(() => prefs.load())

// <html lang dir> follows the UI locale (ar → rtl, en → ltr).
const localeHead = useLocaleHead({ seo: false })
useHead(() => ({ htmlAttrs: { lang: localeHead.value.htmlAttrs?.lang, dir: localeHead.value.htmlAttrs?.dir } }))
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <UiToast />
  <ClientOnly><OfflineBanner /></ClientOnly>
  <!-- Floating mini player: stays on screen across pages, like YouTube's. -->
  <ClientOnly><MiniPlayer /></ClientOnly>
  <!-- Feature 008: the floating prompter window; keeps reading across pages. -->
  <ClientOnly><FloatingHost /></ClientOnly>
</template>
