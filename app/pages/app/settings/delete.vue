<script setup lang="ts">
/**
 * Delete account (US8, T094 — G4, approved: follows the export pattern 6:66 → 6:67). Explains what is removed
 * (the account and its scripts) and what stays (recordings in this browser), asks the person to verify it's them,
 * then shows a done screen and leaves the user signed out.
 * Release 2 (R2-12 `264:1106`): deletion happens 14 days later; the done card gives the date, says signing in before
 * then cancels it, and that files in the person's Drive stay.
 */

definePageMeta({ layout: 'app' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('settings.deleteTitle')} · tilwprompter` })
const auth = useAuthStore()
const errorText = useErrorText()

const step = ref<'confirm' | 'done'>('confirm')
const error = ref('')
const busy = ref(false)
const dueAt = ref<string | null>(null)

const remove = useVerifiedAction(() => useServices().account.deleteAccount())

async function submit() {
  error.value = ''
  busy.value = true
  try {
    const done = await remove()
    if (!done) return
    dueAt.value = done.value?.deletionDueAt ?? null
    step.value = 'done'
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
  }
}

// The session is already gone on the server; clear it here once the user leaves the done screen.
async function finish() {
  auth.setUser(null)
  await navigateTo('/', { replace: true })
}
onBeforeUnmount(() => {
  if (step.value === 'done') auth.setUser(null)
})
</script>

<template>
  <TaskCard v-if="step === 'confirm'" :kicker="t('settings.account')" :title="t('settings.deleteHeading')" :lede="t('settings.deleteLede')">
    <ul class="delete-page__what">
      <li class="delete-page__item delete-page__item--gone">{{ t('settings.deleteGone') }}</li>
      <li class="delete-page__item delete-page__item--stays">{{ t('settings.deleteStays') }}</li>
    </ul>
    <UiBanner v-if="error" tone="error">{{ error }}</UiBanner>
    <template #actions>
      <UiButton tone="danger" :loading="busy" @click="submit">{{ t('settings.deleteConfirm') }}</UiButton>
      <UiButton tone="secondary" to="/app/settings">{{ t('common.cancel') }}</UiButton>
    </template>
  </TaskCard>

  <TaskCard
    v-else
    :kicker="t('settings.account')"
    :title="t('deletion.doneTitle')"
    :lede="dueAt ? t('deletion.doneLede', { date: formatDay(dueAt, locale) }) : t('settings.deletedLede')"
  >
    <ul class="delete-page__what">
      <li class="delete-page__item delete-page__item--stays">{{ t('deletion.cancelHint') }}</li>
      <li class="delete-page__item delete-page__item--stays">{{ t('deletion.driveStays') }}</li>
    </ul>
    <template #actions>
      <UiButton @click="finish">{{ t('settings.toHome') }}</UiButton>
    </template>
  </TaskCard>
</template>
