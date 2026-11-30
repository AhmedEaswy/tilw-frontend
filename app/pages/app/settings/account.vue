<script setup lang="ts">
/**
 * Account (US8, T093 — G5, approved: auth-frame fields inside the settings layout). Edit the name; change
 * the password with the current one, a new one and a confirmation.
 * Release 2 (R2-10/11 `255:724`, additions only): change the email with the current password (pending until the link
 * in the new inbox is opened; Resend / Cancel), and a Devices section listing phones signed in, each with Sign out.
 */
import { isPortError, type Device, type PendingEmail } from '~/services/types'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'app' })
const { t } = useI18n()
useHead({ title: () => `${t('nav.profile')} · tilwprompter` })
const auth = useAuthStore()
const errorText = useErrorText()
const { show } = useToast()

// ---------- name ----------
const name = ref(auth.user?.name ?? '')
watch(() => auth.user?.name, v => v && !nameDirty.value && (name.value = v))
const nameDirty = computed(() => name.value.trim() !== (auth.user?.name ?? ''))
const nameError = ref('')
const savingName = ref(false)
async function saveName() {
  nameError.value = ''
  if (!name.value.trim()) {
    nameError.value = t('auth.nameRequired')
    return
  }
  savingName.value = true
  try {
    auth.setUser(await useServices().account.updatePrefs({ name: name.value.trim() }))
    show(t('settings.nameSaved'))
  } catch (e) {
    nameError.value = errorText(e)
  } finally {
    savingName.value = false
  }
}

// ---------- email change (release 2) ----------
const { locale } = useI18n()
// Fetched again on every visit; a request or cancel puts its answer in the cache.
const pendingRes = useResource({ key: qk.account.pendingEmail, load: async () => (await useServices().account.pendingEmailChange()) ?? null, staleTime: 0 })
const pending = computed<PendingEmail | null>({ get: () => pendingRes.data.value ?? null, set: v => pendingRes.set(v) })
const emailOpen = ref(false)
const newEmail = ref('')
const emailPw = ref('')
const em = reactive<{ email?: string; password?: string; form?: string }>({})
const savingEmail = ref(false)
// A failed check just doesn't show the row.
const pendingChecked = computed(() => pendingRes.loaded.value || !!pendingRes.error.value)
async function requestEmail() {
  em.email = isEmail(normalizeEmail(newEmail.value)) ? undefined : t('auth.emailInvalid')
  em.password = emailPw.value ? undefined : t('auth.passwordRequired')
  em.form = undefined
  if (em.email || em.password) return
  savingEmail.value = true
  try {
    const sent = await useServices().account.requestEmailChange({ email: newEmail.value, password: emailPw.value })
    pending.value = sent
    emailOpen.value = false
    newEmail.value = emailPw.value = ''
    show(t('email.sent', { email: sent.email }))
  } catch (e) {
    if (isPortError(e, 'invalid_credentials')) em.password = t('settings.wrongPassword')
    else if (isPortError(e, 'validation')) em.email = e.fields?.email === 'same' ? t('email.same') : t('auth.emailInvalid')
    else em.form = errorText(e)
  } finally {
    savingEmail.value = false
  }
}
async function resendEmail() {
  try {
    await useServices().account.resendEmailChange()
    show(t('email.resent'))
  } catch (e) {
    show(errorText(e), 'error')
  }
}
async function cancelEmail() {
  try {
    await useServices().account.cancelEmailChange()
    pending.value = null
    show(t('email.cancelled'))
  } catch (e) {
    show(errorText(e), 'error')
  }
}

// ---------- devices (release 2) ----------
const devicesRes = useResource({ key: qk.account.devices, load: () => useServices().account.listDevices(), staleTime: 0 })
const devices = computed(() => devicesRes.data.value ?? null)
const devicesError = computed(() => (devicesRes.error.value ? errorText(devicesRes.error.value) : ''))
const revoking = ref<Device | null>(null)
const revokeOpen = useDialogRef(revoking)
const revocation = useAction({
  run: (d: Device) => useServices().account.revokeDevice(d.id),
  onSuccess: (_, d) => devicesRes.set((devices.value ?? []).filter(x => x.id !== d.id)),
})
const revokeBusy = revocation.busy
async function revoke() {
  const d = revoking.value
  if (!d) return
  try {
    await revocation.run(d)
    show(t('devices.revoked', { name: d.name }))
    revoking.value = null
  } catch (e) {
    show(errorText(e), 'error')
  }
}
const deviceName = (d: Device) => (d.current ? t('devices.thisBrowser') : d.name)

// ---------- password ----------
const current = ref('')
const next = ref('')
const confirm = ref('')
const pw = reactive<{ current?: string; next?: string; confirm?: string; form?: string }>({})
const savingPw = ref(false)
async function changePassword() {
  pw.current = current.value ? undefined : t('auth.passwordRequired')
  pw.next = next.value.length >= PASSWORD_MIN ? undefined : t('auth.passwordMin', { min: PASSWORD_MIN })
  pw.confirm = confirm.value === next.value ? undefined : t('auth.passwordMismatch')
  pw.form = undefined
  if (pw.current || pw.next || pw.confirm) return
  savingPw.value = true
  try {
    await useServices().account.changePassword({ current: current.value, next: next.value })
    current.value = next.value = confirm.value = ''
    show(t('settings.passwordChanged'))
  } catch (e) {
    if (isPortError(e, 'invalid_credentials')) pw.current = t('settings.wrongPassword')
    else if (isPortError(e, 'validation')) pw.next = t('auth.passwordMin', { min: PASSWORD_MIN })
    else pw.form = errorText(e)
  } finally {
    savingPw.value = false
  }
}
</script>

<template>
  <div class="account">
    <NuxtLink to="/app/settings" class="account__back">{{ t('settings.backToSettings') }}</NuxtLink>
    <h1 class="account__title">{{ t('nav.profile') }}</h1>

    <div class="account__cols">
      <form class="ui-card account__card" novalidate @submit.prevent="saveName">
        <h2 class="ui-card__title account__card-title">{{ t('settings.identity') }}</h2>
        <UiField v-model="name" :label="t('auth.invite.name')" autocomplete="name" :maxlength="80" :error="nameError" />
        <UiField :model-value="auth.user?.email ?? ''" type="email" :label="t('auth.email')" readonly :hint="pending ? undefined : t('email.hint')" />
        <!-- Until we know whether an email change is waiting: the link's place, not a "Change email" that may be wrong. -->
        <UiSkeleton v-if="!pendingChecked" h="22px" w="130px" r="4px" />
        <div v-else-if="pending" class="account__pending" role="status">
          <p class="account__pending-text">{{ t('email.pending') }} <b class="account__pending-email" dir="ltr">{{ pending.email }}</b></p>
          <small class="ui-note ui-note--tight">{{ t('email.pendingHint', { date: formatDay(pending.expiresAt, locale) }) }}</small>
          <span class="ui-actions ui-actions--gap-16">
            <button type="button" class="account__link" @click="resendEmail">{{ t('email.resend') }}</button>
            <button type="button" class="account__link account__link--danger" @click="cancelEmail">{{ t('email.cancel') }}</button>
          </span>
        </div>
        <button v-else-if="!emailOpen" type="button" class="account__link account__link--start" @click="emailOpen = true">{{ t('email.change') }}</button>
        <UiButton type="submit" :loading="savingName" :disabled="!nameDirty">{{ t('common.save') }}</UiButton>
      </form>

      <form v-if="emailOpen && !pending" class="ui-card account__card" novalidate @submit.prevent="requestEmail">
        <h2 class="ui-card__title account__card-title">{{ t('email.change') }}</h2>
        <UiBanner v-if="em.form" tone="error">{{ em.form }}</UiBanner>
        <UiField v-model="newEmail" type="email" :label="t('email.newEmail')" autocomplete="email" :error="em.email" />
        <UiField v-model="emailPw" type="password" :label="t('settings.currentPassword')" autocomplete="current-password" :error="em.password" />
        <p class="ui-note ui-note--tight">{{ t('email.note') }}</p>
        <span class="ui-actions ui-actions--gap-16">
          <UiButton type="submit" :loading="savingEmail">{{ t('email.send') }}</UiButton>
          <UiButton tone="secondary" @click="emailOpen = false">{{ t('common.cancel') }}</UiButton>
        </span>
      </form>

      <form class="ui-card account__card" novalidate @submit.prevent="changePassword">
        <h2 class="ui-card__title account__card-title">{{ t('settings.changePassword') }}</h2>
        <UiBanner v-if="pw.form" tone="error">{{ pw.form }}</UiBanner>
        <UiField v-model="current" type="password" :label="t('settings.currentPassword')" autocomplete="current-password" :error="pw.current" />
        <UiField v-model="next" type="password" :label="t('auth.reset.new')" autocomplete="new-password" :hint="t('auth.passwordMin', { min: PASSWORD_MIN })" :error="pw.next" />
        <UiField v-model="confirm" type="password" :label="t('auth.reset.confirm')" autocomplete="new-password" :error="pw.confirm" />
        <UiButton type="submit" :loading="savingPw">{{ t('settings.changePassword') }}</UiButton>
      </form>
    </div>

    <section class="account__devices" aria-labelledby="dev-h">
      <h2 id="dev-h" class="account__devices-title">{{ t('devices.title') }}</h2>
      <p class="ui-note ui-note--tight">{{ t('devices.lede') }}</p>
      <UiBanner v-if="devicesError" tone="error">{{ devicesError }}</UiBanner>
      <SkeletonRegion v-else-if="!devices" data-testid="devices-skeleton">
        <SkeletonRows :count="2" height="72px" lead="icon" title-h="17px" meta-h="14px" trail="text" />
      </SkeletonRegion>
      <ul v-else class="account__device-list">
        <li v-for="d in devices" :key="d.id" class="account__device">
          <UiGlyph :name="d.platform === 'web' ? 'file' : 'mic'" :size="22" class="account__device-icon" />
          <span class="account__device-text">
            <b class="account__device-name" dir="auto">{{ deviceName(d) }}</b>
            <small class="account__device-meta">{{ t(`devices.platform.${d.platform}`) }} · {{ t('devices.since', { date: formatDay(d.createdAt, locale) }) }}<template v-if="d.lastUsedAt"> · {{ t('devices.lastUsed', { when: relativeTime(d.lastUsedAt, locale) }) }}</template></small>
          </span>
          <span v-if="d.current" class="account__here">{{ t('devices.current') }}</span>
          <button v-else type="button" class="account__link account__link--danger" @click="revoking = d">{{ t('devices.signOut') }}</button>
        </li>
      </ul>
    </section>

    <UiDialog v-model:open="revokeOpen" :title="t('devices.confirmTitle', { name: revoking?.name ?? '' })">
      <p>{{ t('devices.confirmLede') }}</p>
      <template #actions>
        <UiButton tone="danger" :loading="revokeBusy" @click="revoke">{{ t('devices.signOut') }}</UiButton>
        <UiButton tone="secondary" @click="revoking = null">{{ t('library.back') }}</UiButton>
      </template>
    </UiDialog>
  </div>
</template>
