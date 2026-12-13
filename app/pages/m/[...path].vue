<script setup lang="ts">
/**
 * `/m/...` links are meant for the phone app (App Links / universal links claim them, see
 * public/.well-known). When one opens here instead, the app isn't installed or the link wasn't handed to it: try the
 * app's own scheme (`tilw://app/...`) and offer it as a button. Public, auth layout like /confirm-signup.
 */
definePageMeta({ layout: 'auth' })
const { t } = useI18n()
useHead({ title: () => `${t('appLink.title')} · tilwprompter`, meta: [{ name: 'robots', content: 'noindex' }] })

const appUrl = ref('')

onMounted(() => {
  const { pathname, search } = window.location
  const rest = pathname.replace(/^\/m\/?/, '').replace(/[^\w\-/.~%]/g, '')
  appUrl.value = `tilw://app/${rest}${search}`
  // A tap brought the person here, so the browser may hand the custom scheme to the app straight away.
  window.location.href = appUrl.value
})
</script>

<template>
  <div class="signup">
    <div class="signup__closed" data-testid="app-link">
      <AuthHeading icon="arrow-action" :title="t('appLink.title')" :lede="t('appLink.lede')" />
      <UiButton v-if="appUrl" :to="appUrl" block icon-end="arrow-action">{{ t('appLink.open') }}</UiButton>
      <NuxtLink to="/app/scripts" class="signup__alt">{{ t('appLink.web') }}</NuxtLink>
    </div>
  </div>
</template>
