<script setup lang="ts">
/**
 * "Continue with Google" (spec 009), drawn to Google's sign-in branding: the official four-colour G, their light and
 * dark surfaces, and their wording. It only starts the flow: the whole page goes to the address the service answers
 * with, and comes back on /auth/google.
 */
import type { GoogleIntent } from '~/services/types'

const props = defineProps<{
  intent: GoogleIntent
  next?: string | null
  invitationToken?: string
  /** Asked on press; false stops (the screen has said why, e.g. the terms are not accepted yet). */
  allow?: () => boolean
}>()

const { t, locale } = useI18n()
const services = useServices()
const errorText = useErrorText()
const busy = ref(false)
const error = ref('')

async function start() {
  if (busy.value || props.allow?.() === false) return
  busy.value = true
  error.value = ''
  try {
    const { url } = await services.auth.googleStart({
      intent: props.intent,
      next: props.next ?? undefined,
      invitationToken: props.invitationToken,
      locale: locale.value === 'en' ? 'en' : 'ar',
    })
    window.location.assign(url)
  } catch (e) {
    error.value = errorText(e)
    busy.value = false
  }
}
// Coming back with the browser's Back button restores the page as it was left: still "busy".
onMounted(() => window.addEventListener('pageshow', reset))
onBeforeUnmount(() => window.removeEventListener('pageshow', reset))
function reset(e: PageTransitionEvent) {
  if (e.persisted) busy.value = false
}
</script>

<template>
  <div class="google">
    <button type="button" class="google__button" :disabled="busy" :aria-busy="busy" @click="start">
      <svg class="google__mark" viewBox="0 0 48 48" width="20" height="20" aria-hidden="true" focusable="false">
        <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
        <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
        <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
      </svg>
      <span>{{ t('auth.google.continue') }}</span>
    </button>
    <p v-if="error" class="ui-error-text" role="alert">{{ error }}</p>
  </div>
</template>

<style scoped>
.google { display: grid; gap: 8px; justify-items: stretch; }
.google__button {
  display: flex; align-items: center; justify-content: center; gap: 10px;
  inline-size: 100%; min-block-size: 44px; padding: 10px 12px;
  background: light-dark(#fff, #131314); color: light-dark(#1f1f1f, #e3e3e3);
  border: 1px solid light-dark(#747775, #8e918f); border-radius: 4px;
  font: 500 14px/20px Roboto, var(--tilw-font-ar); cursor: pointer;
}
.google__button:hover:not(:disabled) { background: light-dark(#f2f2f2, #1e1f20); }
.google__button:focus-visible { outline: 2px solid #1a73e8; outline-offset: 2px; }
.google__button:disabled { opacity: .6; cursor: progress; }
.google__mark { flex: none; }
</style>
