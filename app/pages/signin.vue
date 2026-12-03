<script setup lang="ts">
/** Sign in · existing member (6:62, phone 6:100). T020. */
import { isPortError, PortError } from '~/services/types'

definePageMeta({ layout: 'auth' })
const { t } = useI18n()
useHead({ title: () => `${t('auth.signIn')} · tilwprompter` })

const auth = useAuthStore()
const route = useRoute()
const errorText = useErrorText()
const { show } = useToast()

const email = ref('')
const password = ref('')
const errors = reactive<{ email?: string; password?: string; form?: string }>({})
const busy = ref(false)
const passwordField = ref<{ focus: () => void }>()
// Feature 006: sign-up link only while sign-up is open; a suspended session ends here with the reason.
const { signupOpen } = usePublicSettings()
if (route.query.suspended === '1' || auth.suspended) {
  errors.form = errorText(new PortError('account_suspended'))
  auth.suspended = false
}

// Feature 009: back from Google without a session; say why.
if (route.query.google) {
  const code = googleError(route.query.google)
  errors.form = errorText(new PortError(code), {
    signup_closed: t('auth.google.signupClosed'),
    invitation_email_mismatch: t('errors.invitationEmailMismatch'),
    conflict: t('errors.googleFailed'),
  })
}
const nextPath = () => safeReturnPath(route.query.next) ?? '/app/scripts'

function validate() {
  errors.email = !email.value.trim() ? t('auth.emailRequired') : !isEmail(email.value) ? t('auth.emailInvalid') : undefined
  errors.password = !password.value ? t('auth.passwordRequired') : undefined
  errors.form = undefined
  return !errors.email && !errors.password
}

async function submit() {
  if (busy.value || !validate()) return
  busy.value = true
  try {
    const u = await auth.signIn(email.value.trim(), password.value)
    show(t('auth.welcomeBack', { name: u.name }))
    await navigateTo(nextPath(), { replace: true })
  } catch (e) {
    if (isPortError(e, 'invalid_credentials')) {
      password.value = ''
      passwordField.value?.focus()
    }
    errors.form = errorText(e, { invalid_credentials: t('auth.badCredentials') })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="signin">
    <AuthHeading :title="t('auth.signIn')" :lede="t('auth.signInLede')" />
    <AuthForm :error="errors.form" @submit="submit">
      <UiField
        v-model="email"
        :label="t('auth.email')"
        type="email"
        name="email"
        autocomplete="email"
        placeholder="name@example.com"
        icon="field-mail"
        :error="errors.email"
        autofocus
      />
      <UiField
        ref="passwordField"
        v-model="password"
        :label="t('auth.password')"
        type="password"
        name="password"
        autocomplete="current-password"
        placeholder="••••••••"
        icon="field-lock"
        :error="errors.password"
      >
        <template #aside>
          <NuxtLink to="/forgot-password" class="signin__forgot">{{ t('auth.forgot') }}</NuxtLink>
        </template>
      </UiField>
      <UiButton type="submit" block :loading="busy" icon-end="arrow-action">{{ t('auth.signIn') }}</UiButton>
      <template #alternative>
        <GoogleButton intent="signin" :next="nextPath()" />
        <!-- While sign-up is open this button can create an account, which agrees to the same terms as the form. -->
        <i18n-t v-if="signupOpen" keypath="auth.google.consent" tag="p" scope="global" class="auth-form__consent">
          <template #terms><NuxtLink to="/terms" target="_blank">{{ t('legal.terms') }}</NuxtLink></template>
          <template #privacy><NuxtLink to="/privacy" target="_blank">{{ t('legal.privacy') }}</NuxtLink></template>
        </i18n-t>
      </template>
      <template #footer>
        <span>{{ t('auth.noAccount') }}</span>
        <NuxtLink v-if="signupOpen" to="/signup">{{ t('signup.link') }}</NuxtLink>
        <NuxtLink v-else to="/waitlist">{{ t('auth.joinWaitlist') }}</NuxtLink>
      </template>
    </AuthForm>
  </div>
</template>
