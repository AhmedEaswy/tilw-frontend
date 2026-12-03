<script setup lang="ts">
/**
 * "Verify it's you" (spec 009): asked before the account's sensitive changes. Offers the methods the account has,
 * strongest first: the password, or a six-digit code emailed to the account's address.
 */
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
const options = computed(() => methods.value.map(m => ({ value: m, label: t(`settings.verify.method.${m}`) })))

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
  <UiDialog v-model:open="open" :title="t('settings.verify.title')" @close="cancel">
    <form id="verify-form" class="verify" novalidate @submit.prevent="submit">
      <p class="ui-note ui-note--tight">{{ t('settings.verify.lede') }}</p>
      <UiChoiceGroup v-if="options.length > 1" v-model="method" :options="options" :legend="t('settings.verify.choose')" orientation="horizontal" name="verify-method" />
      <UiField v-if="method === 'password'" v-model="password" type="password" :label="t('auth.password')" autocomplete="current-password" :error="error" autofocus />
      <template v-else>
        <p v-if="sent" class="ui-note ui-note--tight" role="status">{{ t('settings.verify.sentTo', { email: auth.user?.email ?? '' }) }}</p>
        <UiField v-if="sent" v-model="code" :label="t('settings.verify.code')" inputmode="numeric" autocomplete="one-time-code" :maxlength="6" dir="ltr" :error="error" />
        <p v-else-if="error" class="ui-error-text" role="alert">{{ error }}</p>
        <UiButton :tone="sent ? 'ghost' : 'primary'" :loading="sending" :disabled="wait > 0" @click="send">
          {{ wait > 0 ? t('settings.verify.resendIn', { s: wait }) : sent ? t('settings.verify.resend') : t('settings.verify.send') }}
        </UiButton>
      </template>
    </form>
    <template #actions>
      <UiButton type="submit" form="verify-form" :loading="busy" :disabled="method === 'email_code' && !sent">{{ t('settings.verify.submit') }}</UiButton>
      <UiButton tone="secondary" @click="cancel">{{ t('common.cancel') }}</UiButton>
    </template>
  </UiDialog>
</template>

<style scoped>
.verify { display: grid; gap: 14px; }
</style>
