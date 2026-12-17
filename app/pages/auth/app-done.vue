<script setup lang="ts">
/**
 * Where the desktop app's Google sign-in ends in the browser: the app's loopback listener holds Google's redirect
 * until its own sign-in (or link, or "verify it's you") is decided, then sends the browser here with `status=ok`, or
 * `status=error&code=<API error code>`. This page only says how it went and to go back to the app. Public, no session.
 */
import { PortError, type PortErrorCode } from '~/services/types'

definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const route = useRoute()
const errorText = useErrorText()

const ok = computed(() => route.query.status === 'ok')
// The codes the app sends once its own sign-in, link or check is decided (the API's error codes); anything else
// reads as a plain failure.
const CODES: readonly PortErrorCode[] = [
  'google_failed', 'google_denied', 'google_email_unverified', 'account_suspended', 'signup_closed',
  'invitation_email_mismatch', 'token_invalid', 'token_expired', 'conflict', 'validation', 'unauthenticated',
  'verification_required', 'rate_limited', 'network', 'unknown',
]
const code = computed<PortErrorCode>(() => CODES.find(c => c === route.query.code) ?? 'google_failed')
const title = computed(() => ok.value ? t('auth.appDone.title') : t('auth.appDone.errorTitle'))
const lede = computed(() => ok.value
  ? t('auth.appDone.lede')
  : `${errorText(new PortError(code.value), { conflict: t('auth.google.linkTaken') })} ${t('auth.appDone.errorLede')}`)

useHead({ title: () => `${title.value} · tilwprompter`, meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="signup">
    <div class="signup__closed" data-testid="app-done" role="status">
      <AuthHeading :icon="ok ? 'check' : 'close'" :title="title" :lede="lede" />
    </div>
  </div>
</template>
