<script setup lang="ts">
/**
 * Feature 004: the public phone remote (Figma L4 `278:164` / `278:218`, L5 `278:273` / `278:331`, L6 section `284:276`).
 * No account needed. Opened from the studio's QR (the one-time secret is in the hash and removed at once) or by typing
 * the 6-digit code; reconnects on its own with the pairing it kept for up to 10 minutes. Signed in ("Use as remote" in
 * the profile menu or Settings), it also lists the person's own waiting studios to join with one tap.
 */
import type { CommandType } from '~/services/types'

definePageMeta({ layout: 'remote' })
const { t } = useI18n()
const remote = useRemoteStore()
const auth = useAuthStore()
const signedIn = computed(() => auth.status === 'authed')
const router = useRouter()
useHead({ title: () => `${t('remote.pageTitle')} · tilwprompter`, meta: [{ name: 'robots', content: 'noindex' }] })

const s = computed(() => remote.state)
const phase = computed(() => s.value?.phase ?? 'start')
const live = computed(() => !!s.value && s.value.studioPresent && s.value.connection === 'connected')

const code = ref('')
const codeInput = ref<HTMLInputElement>()
const canConnect = computed(() => code.value.replace(/\D/g, '').length === 6 && phase.value !== 'pairing')
const pairError = computed(() => {
  switch (s.value?.pairError) {
    case 'invalid': return t('remote.invalid')
    case 'tooMany': return t('remote.tooMany')
    case 'limit': return t('link.ended.limit')
    case 'network': return t('errors.network')
    default: return ''
  }
})

function onCodeInput(e: Event) {
  code.value = (e.target as HTMLInputElement).value.replace(/\D/g, '').slice(0, 6)
}
async function connect() {
  if (!canConnect.value) return
  await remote.pairWithCode(code.value)
  if (s.value?.pairError) nextTick(() => codeInput.value?.focus())
}
function send(type: CommandType, extra?: { paragraph?: number; wpm?: number }) {
  void remote.send(type, extra)
}
function again() {
  code.value = ''
  remote.again()
  if (signedIn.value) void remote.loadStudios()
  nextTick(() => codeInput.value?.focus())
}
function join(linkId: string) {
  if (phase.value === 'pairing') return
  void remote.join(linkId)
}

const endText = computed(() => linkEndText(t, s.value?.ended))

// US2: keep the screen on while connected, and pick the link back up when the network or the page returns.
useWakeLock(() => phase.value === 'connected')
const wake = () => { if (document.visibilityState === 'visible') void remote.wake() }

onMounted(() => {
  // The QR secret is used once: take it out of the address so it isn't kept in history or reused on reload.
  const secret = window.location.hash.slice(1)
  // Through the router, so its own record of the current location (history.state) loses the secret too.
  if (secret) void router.replace({ path: '/remote', query: {}, hash: '' })
  void remote.start(secret || null)
  // Signed in: the person's own waiting studios, one tap each. The page stays public; this is only extra.
  if (!secret) {
    void auth.init().then(() => {
      if (auth.status === 'authed' && phase.value === 'start') void remote.loadStudios()
    }).catch(() => {})
  }
  window.addEventListener('online', wake)
  document.addEventListener('visibilitychange', wake)
})
onBeforeUnmount(() => {
  window.removeEventListener('online', wake)
  document.removeEventListener('visibilitychange', wake)
})
</script>

<template>
  <!-- Code entry (L4) -->
  <form v-if="phase === 'start' || phase === 'pairing'" class="remote-page__start" novalidate @submit.prevent="connect">
    <h1 class="remote-page__title">{{ t('remote.heading') }}</h1>
    <section v-if="signedIn && remote.studios" class="remote-page__studios" aria-labelledby="remote-studios-title" data-testid="remote-studios">
      <div class="remote-page__studios-head">
        <h2 id="remote-studios-title" class="remote-page__section">{{ t('remote.yourStudios') }}</h2>
        <UiButton type="button" tone="dark" size="sm" :loading="remote.studiosLoading" @click="remote.loadStudios()">{{ t('common.retry') }}</UiButton>
      </div>
      <p v-if="!remote.studios.length" class="remote-page__hint">{{ t('remote.yourStudiosEmpty') }}</p>
      <ul v-else class="remote-page__studio-list">
        <li v-for="studio in remote.studios" :key="studio.id">
          <button type="button" class="remote-page__studio" :disabled="phase === 'pairing'" data-testid="remote-studio" @click="join(studio.id)">
            <span class="remote-page__studio-title">{{ studio.scriptTitle || t('remote.yourStudioUntitled') }}</span>
            <span class="remote-page__studio-meta">{{ studio.host.label }}</span>
          </button>
        </li>
      </ul>
      <h2 class="remote-page__section">{{ t('remote.orTypeCode') }}</h2>
    </section>
    <p class="remote-page__lede">{{ t('remote.enterCode') }}</p>
    <label class="remote-page__field">
      <span class="remote-page__label">{{ t('remote.codeLabel') }}</span>
      <input
        ref="codeInput"
        class="remote-page__code"
        :class="{ 'is-invalid': !!pairError }"
        dir="ltr"
        :value="code"
        inputmode="numeric"
        autocomplete="one-time-code"
        pattern="[0-9]*"
        maxlength="6"
        :aria-invalid="!!pairError"
        :aria-describedby="pairError ? 'code-error' : undefined"
        @input="onCodeInput"
      >
    </label>
    <p v-if="pairError" id="code-error" class="remote-page__error" role="alert">{{ pairError }}</p>
    <UiButton type="submit" tone="cue" block :disabled="!canConnect" :loading="phase === 'pairing'">
      {{ phase === 'pairing' ? t('remote.connecting') : t('remote.connect') }}
    </UiButton>
    <p class="remote-page__hint">{{ t('remote.codeHelp') }}</p>
  </form>

  <!-- A second phone waiting for the studio (L6) -->
  <section v-else-if="phase === 'waitingAccept'" class="remote-page__center" role="status">
    <h1 class="remote-page__title">{{ t('remote.waitingAccept') }}</h1>
    <p class="remote-page__lede">{{ t('remote.waitingAcceptText') }}</p>
    <UiButton tone="ghost" @click="remote.leave()">{{ t('remote.leave') }}</UiButton>
  </section>

  <!-- Controls (L5) -->
  <section v-else-if="phase === 'connected'" class="remote-page__connected">
    <div class="remote-page__topline">
      <p class="remote-page__status" :class="{ 'remote-page__status--off': !live }" role="status">
        <span class="remote-page__dot" aria-hidden="true" />{{ live ? t('remote.connected') : t('remote.studioOffline') }}
      </p>
      <UiButton tone="dark" size="sm" @click="remote.leave()">{{ t('remote.leave') }}</UiButton>
    </div>
    <p v-if="!live" class="remote-page__offline">{{ t('remote.studioOfflineText') }}</p>
    <RemoteControls
      class="remote-page__controls"
      :state="s?.state ?? null"
      :last-result="s?.lastResult ?? null"
      :disabled="!live"
      :previews="s?.previews ?? true"
      @send="send"
    />
  </section>

  <!-- Ended, replaced, declined, left (L6) -->
  <section v-else class="remote-page__center" role="status">
    <h1 class="remote-page__title">{{ t('remote.endedTitle') }}</h1>
    <p class="remote-page__lede">{{ endText }}</p>
    <p class="remote-page__hint">{{ t('remote.newCodeHint') }}</p>
    <UiButton tone="cue" @click="again">{{ t('remote.enterNewCode') }}</UiButton>
  </section>
</template>
