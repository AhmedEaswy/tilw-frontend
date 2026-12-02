<script setup lang="ts">
/** Sign in · existing member (6:62, phone 6:100). T020. */
import { isPortError, PortError, type User } from '~/services/types'

definePageMeta({ layout: 'auth' })
const { t, locale } = useI18n()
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

/** Only return to in-app paths, never to another site. */
function nextPath() {
  const n = route.query.next
  return typeof n === 'string' && (n.startsWith('/app') || n.startsWith('/admin')) && !n.startsWith('//') ? n : '/app/scripts'
}

async function onGoogleAuthenticated(user: User, notice: 'deletion_cancelled' | null, created: boolean) {
  auth.setUser(user)
  auth.notice = notice
  if (created) {
    show(locale.value === 'ar' ? `أهلاً بك في تلو، ${user.name}!` : `Welcome to Tilw, ${user.name}!`)
  } else {
    show(t('auth.welcomeBack', { name: user.name }))
  }
  await navigateTo(nextPath(), { replace: true })
}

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
    </AuthForm>
    <GoogleSignIn @authenticated="onGoogleAuthenticated" />
    <p class="signin__account">
      <span>{{ t('auth.noAccount') }}</span>
      <NuxtLink v-if="signupOpen" to="/signup">{{ t('signup.link') }}</NuxtLink>
      <NuxtLink v-else to="/waitlist">{{ t('auth.joinWaitlist') }}</NuxtLink>
    </p>
  </div>
</template>
