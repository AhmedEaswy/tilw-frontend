<script setup lang="ts">
import { createHttpClient } from '~/services/http/client'
import { isPortError, type User } from '~/services/types'

interface Credential { credential?: string }
interface GoogleIdentity {
  initialize(options: { client_id: string, callback: (result: Credential) => void, nonce: string, ux_mode: 'popup', auto_select: false }): void
  renderButton(element: HTMLElement, options: { type: 'standard', theme: 'outline' | 'filled_black', size: 'large', text: 'continue_with', shape: 'rectangular', width: string, locale: string }): void
}
type SignInResult = (User & { notice?: string }) | { status: 'confirm_account' | 'challenge_expired' | 'email_signup_required' | 'signup_required' }

const props = defineProps<{ invitation?: string, agreed?: boolean, signup?: boolean }>()
const emit = defineEmits<{ authenticated: [user: User, notice: 'deletion_cancelled' | null] }>()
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
  signupRequired: 'ما في حساب تلو مرتبط بهوية Google هذه.',
  emailSignup: 'استخدم التسجيل بالبريد لتأكيد ملكية هذا العنوان.',
  suspended: 'هذا الحساب موقوف.',
} : {
  separator: 'or', pending: 'Getting Google Sign-In ready…', consent: 'Accept the terms before continuing with Google.',
  verify: 'Enter your Tilw password to link your Google account.',
  confirm: 'Confirm linking', retry: 'Try again', cancel: 'Cancel', failure: 'Could not sign in with Google. Try again.',
  wrong: 'Could not confirm your Tilw password.', expired: 'The linking session expired. Start again.',
  inviteOnly: 'Registration is by invitation. Open your invitation link to continue.',
  inviteMismatch: 'Use the Google account that matches the invitation email.',
  signupRequired: 'There is no Tilw account linked to this Google identity.',
  emailSignup: 'Register by email to verify this address.',
  suspended: 'This account is suspended.',
})
const mount = ref<HTMLElement>()
const initializing = ref(false)
const busy = ref(false)
const confirming = ref(false)
const showSignupLink = ref(false)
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

function loadScript(): Promise<GoogleIdentity> {
  const id = identity()
  if (id) return Promise.resolve(id)
  loadingScript ??= new Promise<GoogleIdentity>((resolve, reject) => {
    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client?hl=' + (locale.value === 'ar' ? 'ar' : 'en')
    script.async = true
    script.onload = () => {
      const sdk = identity()
      if (sdk) resolve(sdk)
      else { script.remove(); reject(new Error('Google Sign-In unavailable')) }
    }
    script.onerror = () => { script.remove(); reject(new Error('Google Sign-In unavailable')) }
    document.head.append(script)
  }).catch((e: unknown) => {
    loadingScript = undefined
    throw e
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

function finish(response: SignInResult) {
  if ('status' in response && response.status === 'confirm_account') {
    confirming.value = true
    return
  }
  if ('status' in response && response.status === 'signup_required') {
    showSignupLink.value = true
    error.value = copy.value.signupRequired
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
    password.value = ''
    error.value = copy.value.expired
    void render(true)
    return
  }
  const { notice, ...user } = response as User & { notice?: string }
  emit('authenticated', user as User, notice === 'deletion_cancelled' ? notice : null)
}

async function receive(result: Credential) {
  if (!result.credential || !eligible.value || busy.value || disposed) return
  busy.value = true
  error.value = ''
  showSignupLink.value = false
  nonce = ''
  try {
    const payload = {
      credential: result.credential,
      ...(props.invitation ? { invitation: props.invitation } : {}),
      ...(props.signup ? { signup: true } : {}),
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
  if (!import.meta.client || !enabled.value || confirming.value) return
  const mine = ++generation
  initializing.value = true
  unavailable.value = false
  try {
    const sdk = await loadScript()
    if (disposed || mine !== generation) return
    if (renew || !nonce || Date.now() - nonceAt > 8 * 60 * 1000) {
      nonce = (await api.post<{ nonce: string }>('/auth/google/challenge')).nonce
      nonceAt = Date.now()
    }
    if (disposed || mine !== generation || confirming.value) return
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
      type: 'standard', theme: dark ? 'filled_black' : 'outline', size: 'large', text: 'continue_with', shape: 'rectangular',
      width: String(Math.min(400, Math.floor(el.clientWidth) || 280)),
      locale: locale.value === 'ar' ? 'ar' : 'en',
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

async function restart() {
  error.value = ''
  password.value = ''
  confirming.value = false
  await nextTick()
  await render(true)
}

onMounted(() => {
  enabled.value = config.public.servicesMode === 'http' && !!clientId
    && window.location.origin === config.public.googleSignInOrigin
  if (!enabled.value) return
  themeObserver = new MutationObserver(() => { if (!busy.value && !confirming.value) void render() })
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
  void nextTick(() => render())
})
watch(locale, () => {
  if (!confirming.value) void nextTick(() => render())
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
    <template v-else>
      <div ref="mount" class="google-auth__button" :inert="busy || !eligible" :class="{ 'is-disabled': !eligible }" />
      <p v-if="!eligible" class="google-auth__note">{{ copy.consent }}</p>
      <p v-if="initializing" class="google-auth__note" role="status">{{ copy.pending }}</p>
      <button v-if="unavailable" type="button" class="google-auth__cancel" @click="restart">{{ copy.retry }}</button>
      <p v-if="unavailable && !error" class="google-auth__note" role="alert">{{ copy.failure }}</p>
    </template>
    <p v-if="error" class="ui-error-text" role="alert">{{ error }}</p>
    <NuxtLink v-if="showSignupLink" class="google-auth__cancel" to="/signup">{{ $t('signup.link') }}</NuxtLink>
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
.google-auth__cancel { justify-self: center; background: none; border: 0; color: inherit; text-decoration: underline; cursor: pointer; padding: .375rem; }
</style>
