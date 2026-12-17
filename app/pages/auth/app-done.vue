<script setup lang="ts">
/**
 * Where the desktop app's Google sign-in ends in the browser: the app's loopback listener got Google's answer and
 * sends the browser here with `status=ok`, or `status=error&code=…`. The sign-in itself finishes in the app, so this
 * page only says to go back there. Public, no session needed.
 */
import { PortError, type PortErrorCode } from '~/services/types'

definePageMeta({ layout: 'auth' })
const { t } = useI18n()
const route = useRoute()
const errorText = useErrorText()

const ok = computed(() => route.query.status === 'ok')
// The codes the app sends; anything else reads as a plain failure.
const CODES: readonly PortErrorCode[] = ['google_failed', 'google_denied', 'google_email_unverified', 'account_suspended', 'signup_closed', 'rate_limited', 'network']
const code = computed<PortErrorCode>(() => CODES.find(c => c === route.query.code) ?? 'google_failed')
const title = computed(() => ok.value ? t('auth.appDone.title') : t('auth.appDone.errorTitle'))
const lede = computed(() => ok.value ? t('auth.appDone.lede') : `${errorText(new PortError(code.value))} ${t('auth.appDone.errorLede')}`)

useHead({ title: () => `${title.value} · tilwprompter`, meta: [{ name: 'robots', content: 'noindex' }] })
</script>

<template>
  <div class="signup">
    <div class="signup__closed" data-testid="app-done" role="status">
      <AuthHeading :icon="ok ? 'check' : 'close'" :title="title" :lede="lede" />
    </div>
  </div>
</template>
