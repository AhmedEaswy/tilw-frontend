<script setup lang="ts">
/**
 * "Verify it's you" (spec 009): asked before the account's sensitive changes. Offers the methods the account has,
 * strongest first: the password, or a six-digit code emailed to the account's address.
 */
import type { GlyphName } from '~/components/ui/UiGlyph.vue'
import { isPortError, type VerifyMethod } from '~/services/types'

/** Seconds before another code can be asked for, so a slow inbox doesn't use up the service's allowance. */
const RESEND_AFTER = 60

const { t } = useI18n()
const request = useVerifyRequest()
const services = useServices()
const auth = useAuthStore()
const errorText = useErrorText()

const open = ref(false)
const method = ref<VerifyMethod>('password')
const password = ref('')
const code = ref('')
const error = ref('')
const busy = ref(false)
const sending = ref(false)
const sent = ref(false)
const wait = ref(0)
let timer: ReturnType<typeof setInterval> | undefined

const methods = computed(() => request.value?.methods ?? [])
const ICONS: Record<VerifyMethod, GlyphName> = { password: 'field-lock', email_code: 'mail' }
const tabs = computed(() => methods.value.map(m => ({ value: m, label: t(`settings.verify.method.${m}`), icon: ICONS[m] })))
const panelId = useId()

watch(request, (r) => {
  open.value = !!r
  if (!r) return
  method.value = r.methods[0] ?? 'email_code'
  password.value = code.value = error.value = ''
  sent.value = false
}, { immediate: true })
watch(method, () => (error.value = ''))

function countDown() {
  clearInterval(timer)
  wait.value = RESEND_AFTER
  timer = setInterval(() => {
    if (--wait.value <= 0) clearInterval(timer)
  }, 1000)
}
onBeforeUnmount(() => {
  clearInterval(timer)
  request.value?.done(false)
})

async function send() {
  if (sending.value || wait.value > 0) return
  sending.value = true
  error.value = ''
  try {
    await services.account.sendVerifyCode()
    sent.value = true
    code.value = ''
    countDown()
  } catch (e) {
    error.value = errorText(e)
  } finally {
    sending.value = false
  }
}

async function submit() {
  if (busy.value) return
  const proof = method.value === 'password' ? password.value : code.value.trim()
  if (!proof) {
    error.value = method.value === 'password' ? t('auth.passwordRequired') : t('settings.verify.codeRequired')
    return
  }
  busy.value = true
  error.value = ''
  try {
    await services.account.verify(method.value === 'password' ? { method: 'password', password: proof } : { method: 'email_code', code: proof })
    request.value?.done(true)
  } catch (e) {
    if (isPortError(e, 'code_expired')) code.value = ''
    error.value = errorText(e, { invalid_credentials: t('settings.wrongPassword') })
  } finally {
    busy.value = false
  }
}
const cancel = () => request.value?.done(false)
</script>

<template>
  <UiDialog v-model:open="open" art="/brand/verify-shield.svg" :title="t('settings.verify.title')" :lede="t('settings.verify.lede')" @close="cancel">
    <form id="verify-form" class="verify" novalidate @submit.prevent="submit">
      <UiTabs v-if="tabs.length > 1" v-model="method" class="verify__methods" :tabs="tabs" :label="t('settings.verify.choose')" variant="pills" stretch :panels="false" :controls="panelId" />
      <div :id="panelId" class="verify__panel">
        <UiField v-if="method === 'password'" v-model="password" type="password" :label="t('auth.password')" autocomplete="current-password" icon="field-lock" :error="error" autofocus />
        <template v-else>
          <p v-if="sent" class="verify__sent" role="status">{{ t('settings.verify.sentTo', { email: auth.user?.email ?? '' }) }}</p>
          <p v-else class="verify__sent">{{ t('settings.verify.willSend', { email: auth.user?.email ?? '' }) }}</p>
          <UiField v-if="sent" v-model="code" class="verify__code" :label="t('settings.verify.code')" inputmode="numeric" autocomplete="one-time-code" :maxlength="6" dir="ltr" :error="error" />
          <p v-else-if="error" class="ui-error-text" role="alert">{{ error }}</p>
          <UiButton :tone="sent ? 'secondary' : 'primary'" :loading="sending" :disabled="wait > 0" @click="send">
            {{ wait > 0 ? t('settings.verify.resendIn', { s: wait }) : sent ? t('settings.verify.resend') : t('settings.verify.send') }}
          </UiButton>
        </template>
      </div>
    </form>
    <template #actions>
      <!-- Until a code is sent there is nothing to check; "Email me a code" is the one action then. -->
      <UiButton v-if="method === 'password' || sent" type="submit" form="verify-form" :loading="busy">{{ t('settings.verify.submit') }}</UiButton>
      <UiButton tone="secondary" @click="cancel">{{ t('common.cancel') }}</UiButton>
    </template>
  </UiDialog>
</template>

<style scoped>
.verify { display: grid; gap: 20px; }
/* The two ways side by side, icon beside label; the chosen one is outlined in the action colour. */
.verify__methods :deep(.ui-tabs__list) { display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 12px; inline-size: auto; padding: 0; background: none; overflow: visible; }
.verify__methods :deep(.ui-tabs__tab) { flex-direction: row; gap: 10px; min-block-size: 52px; padding: 10px 12px; border: 1px solid var(--tilw-border-subtle); border-radius: 12px; background: var(--tilw-surface-white); box-shadow: none; white-space: normal; }
.verify__methods :deep(.ui-tabs__tab[aria-selected='true']) { border-color: var(--tilw-action-primary); background: var(--tilw-surface-selected); color: var(--tilw-action-primary); box-shadow: inset 0 0 0 1px var(--tilw-action-primary); }
.verify__methods :deep(.ui-tabs__tab .ui-glyph) { inline-size: 20px !important; block-size: 20px !important; }
.verify__panel { display: grid; gap: 14px; align-content: start; }
.verify__sent { margin: 0; text-align: center; font-size: 15px; line-height: 1.6; overflow-wrap: anywhere; }
.verify__code :deep(input) { text-align: center; letter-spacing: .5em; font-size: 22px; }
</style>
