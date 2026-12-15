<script setup lang="ts">
import { INDEXABLE_PATHS } from '~/utils/seo'

const prefs = usePrefsStore()
onMounted(() => prefs.load())

// <html lang dir> follows the UI locale (ar → rtl, en → ltr).
const localeHead = useLocaleHead({ seo: false })
useHead(() => ({ htmlAttrs: { lang: localeHead.value.htmlAttrs?.lang, dir: localeHead.value.htmlAttrs?.dir } }))

// Only the landing and the legal pages ask to be listed by search engines; a staging site asks for nothing.
const route = useRoute()
const { environment } = useRuntimeConfig().public
useHead(() => ({
  meta: environment === 'staging' || !INDEXABLE_PATHS.includes(route.path.replace(/(.)\/+$/, '$1'))
    ? [{ name: 'robots', content: 'noindex' }]
    : [],
}))
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
  <UiToast />
  <ClientOnly><OfflineBanner /></ClientOnly>
  <!-- Voice features (dictation, follow my voice) need Chrome, Edge or Safari. -->
  <ClientOnly><VoiceBrowserAlert /></ClientOnly>
  <!-- Floating mini player: stays on screen across pages, like YouTube's. -->
  <ClientOnly><MiniPlayer /></ClientOnly>
  <!-- Feature 008: the floating prompter window; keeps reading across pages. -->
  <ClientOnly><FloatingHost /></ClientOnly>
</template>
