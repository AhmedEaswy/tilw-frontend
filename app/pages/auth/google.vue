<script setup lang="ts">
/**
 * Where the service sends the person after Google (spec 009): reads the outcome, picks up the new session and moves
 * on. A refusal goes to sign-in with the reason, or, for someone already signed in (adding Google in settings), back
 * to where they were.
 */
import { PortError } from '~/services/types'

definePageMeta({ layout: 'auth' })
const { t } = useI18n()
useHead({ title: () => `${t('auth.google.signingIn')} · tilwprompter`, meta: [{ name: 'robots', content: 'noindex' }] })

const route = useRoute()
const auth = useAuthStore()
const errorText = useErrorText()
const { show } = useToast()
const ACCOUNT = '/app/settings/account'

onMounted(async () => {
  const result = readGoogleReturn(route.query)
  // The service changed the session behind the app's back: ask again who is signed in.
  await auth.recheck()

  if (result.ok && auth.status === 'authed') {
    auth.notice = result.notice
    const name = auth.user?.name ?? ''
    show(result.linked ? t('auth.google.linked') : result.created ? t('signup.confirmedWelcome', { name }) : t('auth.welcomeBack', { name }))
    return navigateTo(result.next ?? (result.linked ? ACCOUNT : '/app/scripts'), { replace: true })
  }

  const code = result.ok ? 'google_failed' : result.code
  if (auth.status === 'authed') {
    show(errorText(new PortError(code), { conflict: t('auth.google.linkTaken') }), 'error')
    return navigateTo(result.next ?? ACCOUNT, { replace: true })
  }
  return navigateTo({ path: '/signin', query: { google: code, ...(result.next ? { next: result.next } : {}) } }, { replace: true })
})
</script>

<template>
  <div class="google-return">
    <AuthHeading :title="t('auth.google.signingIn')" :lede="t('auth.google.signingInLede')" />
    <LogoMotion motion="load" :width="56" />
    <p class="ui-note" role="status">{{ t('common.loading') }}</p>
  </div>
</template>
