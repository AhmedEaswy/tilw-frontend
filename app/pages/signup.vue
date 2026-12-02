<script setup lang="ts">
/**
 * Public sign-up (feature 006 US6, Figma D11 `314:100` open, `314:132` invite-only): while sign-up is open, name,
 * email and password send a confirmation link; opening it (/confirm-signup) creates the account on Free. The "check
 * your email" answer is the same whether or not the address has an account. While invite-only (the default, and the
 * answer `signup_closed`), it explains that and points to the waitlist.
 */
import { isPortError, type User } from '~/services/types'

definePageMeta({ layout: 'auth' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('signup.title')} · tilwprompter` })

const auth = useAuthStore()
const errorText = useErrorText()
const { settings, signupOpen, load } = usePublicSettings()
/** The service said "closed" on submit (the mode changed while the form was open). */
const closed = ref(false)
const open = computed(() => signupOpen.value && !closed.value)

const name = ref('')
const email = ref('')
const password = ref('')
const agreed = ref(false)
const errors = reactive<{ name?: string; email?: string; password?: string; agree?: string; form?: string }>({})
const busy = ref(false)
/** The address the link was sent to, once submitted. */
const sentTo = ref('')
const isMock = useRuntimeConfig().public.servicesMode === 'mock'

async function onGoogleAuthenticated(user: User, notice: 'deletion_cancelled' | null) {
  auth.setUser(user)
  auth.notice = notice
  await navigateTo('/app/scripts', { replace: true })
}

async function submit() {
  errors.name = !name.value.trim() ? t('auth.nameRequired') : undefined
  errors.email = !email.value.trim() ? t('auth.emailRequired') : !isEmail(email.value) ? t('auth.emailInvalid') : undefined
  errors.password = password.value.length < PASSWORD_MIN ? t('auth.passwordMin', { min: PASSWORD_MIN }) : undefined
  errors.agree = !agreed.value ? t('auth.invite.agreeRequired') : undefined
  errors.form = undefined
  if (errors.name || errors.email || errors.password || errors.agree || busy.value) return
  busy.value = true
  try {
    const { email: to } = await auth.signUp({ name: name.value.trim(), email: email.value.trim(), password: password.value, locale: locale.value === 'en' ? 'en' : 'ar' })
    sentTo.value = to
    password.value = ''
  } catch (e) {
    if (isPortError(e, 'signup_closed')) {
      closed.value = true
      void load(true)
    } else if (isPortError(e, 'validation') && e.fields?.email) {
      errors.email = e.fields.email === 'taken' || /taken|exists|already/i.test(e.fields.email) ? t('signup.emailTaken') : t('auth.emailInvalid')
    } else {
      errors.form = errorText(e)
    }
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="signup">
    <p v-if="!settings && !closed" class="signup__checking" role="status">{{ t('common.loading') }}</p>

    <div v-else-if="sentTo" class="signup__closed" data-testid="signup-sent">
      <AuthHeading icon="mail-check" :title="t('signup.sentTitle')" :lede="t('signup.sentLede', { email: sentTo })" />
      <UiButton to="/signin" block icon-end="arrow-action">{{ t('auth.signIn') }}</UiButton>
      <button type="button" class="signup__alt" @click="sentTo = ''">{{ t('signup.useOther') }}</button>
      <UiBanner v-if="isMock" tone="info">
        {{ t('auth.recovery.mockHint') }} <NuxtLink to="/__mock" class="ltr">/__mock</NuxtLink>
      </UiBanner>
    </div>

    <template v-else-if="open">
      <AuthHeading :title="t('signup.title')" :lede="t('signup.lede')" />
      <AuthForm :error="errors.form" @submit="submit">
        <UiField v-model="name" :label="t('auth.invite.name')" name="name" autocomplete="name" :placeholder="t('auth.invite.namePlaceholder')" :maxlength="120" :error="errors.name" autofocus />
        <UiField v-model="email" :label="t('auth.email')" type="email" name="email" autocomplete="email" placeholder="name@example.com" icon="field-mail" :error="errors.email" />
        <UiField
          v-model="password"
          :label="t('auth.password')"
          type="password"
          name="new-password"
          autocomplete="new-password"
          icon="field-lock"
          :hint="t('auth.passwordMin', { min: PASSWORD_MIN })"
          :error="errors.password"
        />
        <div class="signup__agree" :class="{ 'is-invalid': errors.agree }">
          <label>
            <input v-model="agreed" type="checkbox" :aria-invalid="errors.agree ? 'true' : undefined" aria-describedby="agree-err">
            <i18n-t keypath="auth.invite.agree" tag="span" scope="global">
              <template #terms><NuxtLink to="/terms" target="_blank">{{ t('legal.terms') }}</NuxtLink></template>
              <template #privacy><NuxtLink to="/privacy" target="_blank">{{ t('legal.privacy') }}</NuxtLink></template>
            </i18n-t>
          </label>
          <p v-if="errors.agree" id="agree-err" class="ui-error-text ui-error-text--meta" role="alert">{{ errors.agree }}</p>
        </div>
        <UiButton type="submit" block :loading="busy" icon-end="arrow-action">{{ t('signup.submit') }}</UiButton>
      </AuthForm>
      <GoogleSignIn signup :agreed="agreed" @authenticated="onGoogleAuthenticated" />
      <p class="signup__account">
        <span>{{ t('auth.invite.haveAccount') }}</span>
        <NuxtLink to="/signin">{{ t('auth.signIn') }}</NuxtLink>
      </p>
    </template>

    <div v-else class="signup__closed" data-testid="signup-closed">
      <AuthHeading icon="mail" :title="t('signup.closedTitle')" :lede="t('signup.closedLede')" />
      <UiButton to="/waitlist" block icon-end="arrow-action">{{ t('auth.joinWaitlist') }}</UiButton>
      <NuxtLink to="/signin" class="signup__alt">{{ t('auth.invite.haveAccount') }}</NuxtLink>
    </div>
  </div>
</template>

<style scoped>
.signup:has(.google-auth) { max-inline-size: 400px; margin-inline: auto; }
.signup__account { display: flex; flex-wrap: wrap; justify-content: center; gap: 6px 12px; margin: 18px 0 0; text-align: center; }
</style>
