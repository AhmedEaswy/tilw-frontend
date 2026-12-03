<script setup lang="ts">
import '~/assets/css/features/app/index.css'
/**
 * 404 and unexpected errors (US9, T104 — G10, no frame: built from the paper surface, signature and the
 * task-card type scale). Offers the way home, and the scripts library when the user is signed in.
 */
import type { NuxtError } from '#app'

const props = defineProps<{ error: NuxtError }>()
const { t } = useI18n()
const auth = useAuthStore()

const notFound = computed(() => props.error?.statusCode === 404)
useHead({ title: () => `${notFound.value ? t('errorPage.notFoundTitle') : t('errorPage.title')} · tilwprompter`, meta: [{ name: 'robots', content: 'noindex' }] })

function home() {
  clearError({ redirect: '/' })
}
function library() {
  clearError({ redirect: '/app/scripts' })
}
function retry() {
  clearError()
  if (import.meta.client) window.location.reload()
}
</script>

<template>
  <div class="error-page">
    <header class="error-page__top">
      <a href="/" class="error-page__brand" :aria-label="t('nav.home')" @click.prevent="home"><BrandSignature :width="143" /></a>
    </header>
    <main class="error-page__body">
      <!-- A missing page: the mark looks around for it. -->
      <LogoMotion v-if="notFound" class="error-page__mark" motion="blink" hover="blink" :every="5" />
      <p class="error-page__code" dir="ltr">{{ error?.statusCode ?? 500 }}</p>
      <h1 class="error-page__title">{{ notFound ? t('errorPage.notFoundTitle') : t('errorPage.title') }}</h1>
      <p class="ui-lede ui-lede--xl error-page__lede">{{ notFound ? t('errorPage.notFoundLede') : t('errorPage.lede') }}</p>
      <div class="ui-actions error-page__actions">
        <UiButton v-if="auth.status === 'authed'" @click="library">{{ t('library.backToScripts') }}</UiButton>
        <UiButton v-if="!notFound" :tone="auth.status === 'authed' ? 'secondary' : 'primary'" @click="retry">{{ t('common.retry') }}</UiButton>
        <UiButton tone="secondary" @click="home">{{ t('nav.backToSite') }}</UiButton>
      </div>
    </main>
  </div>
</template>
