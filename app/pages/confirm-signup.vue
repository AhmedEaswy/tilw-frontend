<script setup lang="ts">
/**
 * Opens the link emailed by sign-up: the account is created on Free and signed in, then the studio opens. An expired
 * or used link explains that and points back to sign-up. Public, auth layout like /signup.
 */
import { isPortError } from '~/services/types'

definePageMeta({ layout: 'auth' })
const { t } = useI18n()
useHead({ title: () => `${t('signup.confirmTitle')} · tilwprompter` })

type ConfirmState = 'checking' | 'expired' | 'invalid' | 'closed' | 'error'

const route = useRoute()
const auth = useAuthStore()
const { show } = useToast()
const nuxtApp = useNuxtApp() as ReturnType<typeof useNuxtApp> & { _signupConfirm?: Record<string, Promise<ConfirmState | null>> }
const state = ref<ConfirmState>('checking')

/** null when the account was created and signed in. */
async function confirm(token: string): Promise<ConfirmState | null> {
  try {
    const u = await auth.confirmSignUp(token)
    show(t('signup.confirmedWelcome', { name: u.name }), 'success')
    return null
  } catch (e) {
    return isPortError(e, 'token_expired') ? 'expired' : isPortError(e, 'token_invalid') ? 'invalid' : isPortError(e, 'signup_closed') ? 'closed' : 'error'
  }
}

// Read once mounted (the page is prerendered without a query); one request per token and page load, as confirm-email.
onMounted(async () => {
  const token = new URLSearchParams(window.location.search).get('token') ?? (typeof route.query.token === 'string' ? route.query.token : '')
  if (!token) return void (state.value = 'invalid')
  const inflight = (nuxtApp._signupConfirm ??= {})
  const result = await (inflight[token] ??= confirm(token))
  if (result) state.value = result
  else await navigateTo('/app/scripts', { replace: true })
})

const title = computed(() => ({
  checking: '',
  expired: t('signup.expiredTitle'),
  invalid: t('signup.invalidTitle'),
  closed: t('signup.closedTitle'),
  error: t('errors.unknown'),
})[state.value])
const lede = computed(() => state.value === 'expired' ? t('signup.expiredLede') : state.value === 'closed' ? t('signup.closedLede') : t('signup.invalidLede'))
</script>

<template>
  <!-- Reuses the sign-up page's styles (signup.css). -->
  <div class="signup">
    <p v-if="state === 'checking'" class="signup__checking" role="status" aria-busy="true">{{ t('common.loading') }}</p>
    <div v-else class="signup__closed" data-testid="signup-confirm">
      <AuthHeading icon="mail" :title="title" :lede="lede" />
      <UiButton v-if="state === 'closed'" to="/waitlist" block icon-end="arrow-action">{{ t('auth.joinWaitlist') }}</UiButton>
      <UiButton v-else to="/signup" block icon-end="arrow-action">{{ t('signup.again') }}</UiButton>
      <NuxtLink to="/signin" class="signup__alt">{{ t('auth.invite.haveAccount') }}</NuxtLink>
    </div>
  </div>
</template>
