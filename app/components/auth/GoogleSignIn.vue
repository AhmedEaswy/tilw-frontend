<script setup lang="ts">
import { createHttpClient } from '~/services/http/client'
import { isPortError, type User } from '~/services/types'

interface Credential { credential?: string }
interface GoogleIdentity {
  initialize(options: { client_id: string, callback: (result: Credential) => void, nonce: string, ux_mode: 'popup', auto_select: false }): void
  renderButton(element: HTMLElement, options: { type: 'standard', theme: 'outline' | 'outline_dark', size: 'large', text: 'continue_with', shape: 'rectangular', width: string, locale: string }): void
}
type SignInResult = (User & { notice?: string }) | { status: 'confirm_signup', ticket: string } | { status: 'confirm_account' | 'challenge_expired' | 'email_signup_required' | 'signup_required' }

const props = defineProps<{ invitation?: string, agreed?: boolean, signup?: boolean }>()
const emit = defineEmits<{ authenticated: [user: User, notice: 'deletion_cancelled' | null, created: boolean] }>()
const { locale } = useI18n()
const config = useRuntimeConfig()
const clientId = String(config.public.googleSignInClientId || '')
const enabled = ref(false)
const api = createHttpClient({ baseUrl: config.public.apiBaseUrl })
const copy = computed(() => locale.value === 'ar' ? {
  separator: 'أو', pending: 'جارٍ تجهيز الدخول عبر Google…', consent: 'وافق على الشروط أولاً للمتابعة باستخدام Google.',
  verify: 'أدخل كلمة مرور حساب تلو لتربطه بحساب Google.',
  confirm: 'تأكيد الربط', retry: 'إعادة المحاولة', cancel: 'إلغاء', failure: 'تعذر تسجيل الدخول باستخدام Google. حاول مرة أخرى.',
  wrong: 'تعذر تأكيد كلمة مرور حساب تلو.', expired: 'انتهت صلاحية الربط. ابدأ المحاولة من جديد.',
  inviteOnly: 'التسجيل بالدعوة حالياً. افتح رابط دعوتك للمتابعة.',
  inviteMismatch: 'استخدم حساب Google المطابق لبريد الدعوة.',
  signupPrompt: 'هذا الحساب جديد على تلو. وافق على الشروط لإنشاء حسابك والمتابعة.',
  emailSignup: 'استخدم التسجيل بالبريد لتأكيد ملكية هذا العنوان.',
  suspended: 'هذا الحساب موقوف.',
} : {
  separator: 'or', pending: 'Getting Google Sign-In ready…', consent: 'Accept the terms before continuing with Google.',
  verify: 'Enter your Tilw password to link your Google account.',
  confirm: 'Confirm linking', retry: 'Try again', cancel: 'Cancel', failure: 'Could not sign in with Google. Try again.',
  wrong: 'Could not confirm your Tilw password.', expired: 'The linking session expired. Start again.',
  inviteOnly: 'Registration is by invitation. Open your invitation link to continue.',
  inviteMismatch: 'Use the Google account that matches the invitation email.',
  signupPrompt: 'New to Tilw? Accept the terms to create your account and continue.',
  emailSignup: 'Register by email to verify this address.',
  suspended: 'This account is suspended.',
})
const mount = ref<HTMLElement>()
const initializing = ref(false)
const busy = ref(false)
const confirming = ref(false)
const signupTicket = ref('')
const confirmingSignup = computed(() => !!signupTicket.value)
const signupAgreed = ref(false)
const pendingConfirmation = computed(() => confirming.value || confirmingSignup.value)
const googleLocale = computed(() => locale.value === 'ar' ? 'ar' : 'en')
const unavailable = ref(false)
const error = ref('')
const password = ref('')
const eligible = computed(() => !(props.signup || props.invitation) || props.agreed === true)
let nonce = ''
let nonceAt = 0
let generation = 0
let disposed = false
let themeObserver: MutationObserver | undefined

function identity() {
  return (window as Window & { google?: { accounts?: { id?: GoogleIdentity } } }).google?.accounts?.id
}
let loadingScript: Promise<GoogleIdentity> | undefined
let loadingLocale: string | undefined

async function loadScript(language: 'ar' | 'en'): Promise<GoogleIdentity> {
  if (loadingScript) {
    if (loadingLocale === language) return loadingScript
    await loadingScript.catch(() => {})
    return loadScript(language)
  }

  const previous = document.querySelector<HTMLScriptElement>('script[data-tilw-google-sdk]')
  const sdk = identity()
  if (previous?.dataset.tilwGoogleSdk === language && sdk) return sdk
  previous?.remove()

  loadingLocale = language
  loadingScript = new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script')
    script.dataset.tilwGoogleSdk = language
    script.src = 'https://accounts.google.com/gsi/client?hl=' + language
    script.async = true
    script.onload = () => {
      const id = identity()
      if (id) resolve(id)
      else { script.remove(); reject(new Error('Google Sign-In unavailable')) }
    }
    script.onerror = () => { script.remove(); reject(new Error('Google Sign-In unavailable')) }
    document.head.append(script)
  }).finally(() => {
    loadingScript = undefined
    loadingLocale = undefined
  })
  return loadingScript
}

function describe(e: unknown, confirmingPassword = false) {
  if (isPortError(e, 'signup_closed')) return copy.value.inviteOnly
  if (isPortError(e, 'account_suspended')) return copy.value.suspended
  if (confirmingPassword && isPortError(e, 'invalid_credentials')) return copy.value.wrong
  if (props.invitation && isPortError(e, 'invalid_credentials')) return copy.value.inviteMismatch
  return copy.value.failure
}

function finish(response: SignInResult, created = false) {
  if ('status' in response && response.status === 'confirm_account') {
    confirming.value = true
    return
  }
  if ('status' in response && response.status === 'confirm_signup') {
    signupTicket.value = response.ticket
    signupAgreed.value = false
    void nextTick(() => signupHeading.value?.focus())
    return
  }
  if ('status' in response && response.status === 'signup_required') {
    error.value = copy.value.failure
    void render(true)
    return
  }
  if ('status' in response && response.status === 'email_signup_required') {
    error.value = copy.value.emailSignup
    void render(true)
    return
  }
  if ('status' in response && response.status === 'challenge_expired') {
    confirming.value = false
    signupTicket.value = ''
    signupAgreed.value = false
    password.value = ''
    error.value = copy.value.expired
    void render(true)
    return
  }
  const { notice, ...user } = response as User & { notice?: string }
  emit('authenticated', user as User, notice === 'deletion_cancelled' ? notice : null, created)
}

async function receive(result: Credential) {
  if (!result.credential || !eligible.value || busy.value || disposed) return
  busy.value = true
  error.value = ''
  nonce = ''
  try {
    const payload = {
      credential: result.credential,
      ...(props.invitation ? { invitation: props.invitation } : {}),
      ...(props.signup ? { signup: true } : {}),
      ...(!props.signup && !props.invitation ? { continue_signup: true } : {}),
      ...((props.invitation || props.signup) ? { agreed: props.agreed === true } : {}),
      locale: locale.value === 'ar' ? 'ar' : 'en',
    }
    finish(await api.post<SignInResult>('/auth/google', payload))
  } catch (e) {
    error.value = describe(e)
    void render(true)
  } finally {
    busy.value = false
  }
}

async function render(renew = false) {
  if (!import.meta.client || !enabled.value || pendingConfirmation.value) return
  const mine = ++generation
  initializing.value = true
  unavailable.value = false
  try {
    const language = googleLocale.value
    const sdk = await loadScript(language)
    if (disposed || mine !== generation) return
    if (renew || !nonce || Date.now() - nonceAt > 8 * 60 * 1000) {
      nonce = (await api.post<{ nonce: string }>('/auth/google/challenge')).nonce
      nonceAt = Date.now()
    }
    if (disposed || mine !== generation || pendingConfirmation.value) return
    await nextTick()
    const el = mount.value
    if (!el) return
    el.replaceChildren()
    sdk.initialize({ client_id: clientId, callback: receive, nonce, ux_mode: 'popup', auto_select: false })
    const root = document.documentElement
    const scheme = getComputedStyle(root).colorScheme
    const dark = root.dataset.theme === 'dark' || (!root.dataset.theme && (scheme === 'dark'
      || (scheme !== 'light' && window.matchMedia('(prefers-color-scheme: dark)').matches)))
    sdk.renderButton(el, {
      type: 'standard', theme: dark ? 'outline_dark' : 'outline', size: 'large', text: 'continue_with', shape: 'rectangular',
      width: String(Math.min(400, Math.floor(el.clientWidth) || 280)),
      locale: language,
    })
  } catch {
    if (mine === generation && !disposed) unavailable.value = true
  } finally {
    if (mine === generation && !disposed) initializing.value = false
  }
}

async function confirmLink() {
  if (!password.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    finish(await api.post<SignInResult>('/auth/google/confirm', { password: password.value }))
  } catch (e) {
    error.value = describe(e, true)
  } finally {
    password.value = ''
    busy.value = false
  }
}

const signupHeading = ref<HTMLElement>()

async function confirmSignup() {
  if (!signupAgreed.value || busy.value) return
  busy.value = true
  error.value = ''
  try {
    finish(await api.post<SignInResult>('/auth/google/confirm', { agreed: true, ticket: signupTicket.value }), true)
  } catch (e) {
    error.value = describe(e)
    if (isPortError(e, 'signup_closed') || isPortError(e, 'invalid_credentials')) {
      signupTicket.value = ''
      signupAgreed.value = false
      void nextTick(() => render(true))
    }
  } finally {
    busy.value = false
  }
}

async function restart() {
  error.value = ''
  password.value = ''
  confirming.value = false
  signupTicket.value = ''
  signupAgreed.value = false
  await nextTick()
  await render(true)
}

onMounted(() => {
  enabled.value = config.public.servicesMode === 'http' && !!clientId
    && window.location.origin === config.public.googleSignInOrigin
  if (!enabled.value) return
  themeObserver = new MutationObserver(() => { if (!busy.value && !pendingConfirmation.value) void render() })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  void nextTick(() => render())
})
watch(googleLocale, () => {
  if (!pendingConfirmation.value && !busy.value) void nextTick(() => render())
})
onBeforeUnmount(() => { disposed = true; themeObserver?.disconnect() })
</script>

<template>
  <section v-if="enabled" class="google-auth">
    <p class="google-auth__divider">{{ copy.separator }}</p>
    <template v-if="confirming">
      <p class="google-auth__note">{{ copy.verify }}</p>
      <form class="google-auth__form" @submit.prevent="confirmLink">
        <UiField v-model="password" :label="$t('auth.password')" type="password" name="google-link-password" autocomplete="current-password" />
        <UiButton type="submit" block :loading="busy" :disabled="!password">{{ copy.confirm }}</UiButton>
        <button type="button" class="google-auth__cancel" :disabled="busy" @click="restart">{{ copy.cancel }}</button>
      </form>
    </template>
    <template v-else-if="confirmingSignup">
      <p ref="signupHeading" tabindex="-1" class="google-auth__note">{{ copy.signupPrompt }}</p>
      <form class="google-auth__form" @submit.prevent="confirmSignup">
        <label class="google-auth__agree">
          <input v-model="signupAgreed" type="checkbox" :disabled="busy">
          <i18n-t keypath="auth.invite.agree" tag="span" scope="global">
            <template #terms><NuxtLink to="/terms" target="_blank">{{ $t('legal.terms') }}</NuxtLink></template>
            <template #privacy><NuxtLink to="/privacy" target="_blank">{{ $t('legal.privacy') }}</NuxtLink></template>
          </i18n-t>
        </label>
        <UiButton type="submit" block :loading="busy" :disabled="!signupAgreed">{{ $t('signup.submit') }}</UiButton>
        <button type="button" class="google-auth__cancel" :disabled="busy" @click="restart">{{ copy.cancel }}</button>
      </form>
    </template>
    <template v-else>
      <div ref="mount" class="google-auth__button" :inert="busy || !eligible" :class="{ 'is-disabled': !eligible }" />
      <p v-if="!eligible" class="google-auth__note">{{ copy.consent }}</p>
      <p v-if="initializing" class="google-auth__note" role="status">{{ copy.pending }}</p>
      <button v-if="unavailable" type="button" class="google-auth__cancel" @click="restart">{{ copy.retry }}</button>
      <p v-if="unavailable && !error" class="google-auth__note" role="alert">{{ copy.failure }}</p>
    </template>
    <p v-if="error" class="ui-error-text" role="alert">{{ error }}</p>
  </section>
</template>

<style scoped>
.google-auth { display: grid; gap: .75rem; margin-block-start: .875rem; }
.google-auth__divider { display: flex; align-items: center; gap: .75rem; margin: 0; text-align: center; font-size: .875rem; line-height: 1.35; }
.google-auth__divider::before, .google-auth__divider::after { content: ''; flex: 1; border-block-start: 1px solid currentColor; opacity: .25; }
.google-auth__button { width: min(100%, 400px); min-width: 0; justify-self: center; }
.google-auth__button.is-disabled { opacity: .64; }
.google-auth__note { margin: 0; font-size: .875rem; line-height: 1.65; text-align: center; }
.google-auth__form { display: grid; gap: .75rem; }
.google-auth__agree { display: flex; align-items: flex-start; gap: .625rem; font-size: .875rem; line-height: 1.65; }
.google-auth__agree input { flex: none; inline-size: 1rem; block-size: 1rem; margin: .2em 0 0; }
.google-auth__agree a { color: inherit; text-decoration: underline; text-underline-offset: .15em; }
.google-auth__cancel { justify-self: center; background: none; border: 0; color: inherit; text-decoration: underline; cursor: pointer; padding: .375rem; }
</style>
