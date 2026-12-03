<script setup lang="ts">
/**
 * Account export (US8, T091): verify it's you → download requested (6:67). The file is the
 * account and its scripts as JSON (`tilw-account-v1.json`); recordings are downloaded from the library.
 */

definePageMeta({ layout: 'app' })
const { t } = useI18n()
useHead({ title: () => `${t('settings.exportTitle')} · tilwprompter` })
const errorText = useErrorText()

const FILE = 'tilw-account-v1.json'
const step = ref<'confirm' | 'sent'>('confirm')
const error = ref('')
const busy = ref(false)
let lastBlob: Blob | null = null

function save(blob: Blob) {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = FILE
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

const download = useVerifiedAction(() => useServices().account.exportData())

async function submit() {
  error.value = ''
  busy.value = true
  try {
    const done = await download()
    if (!done) return
    lastBlob = done.value
    save(done.value)
    step.value = 'sent'
  } catch (e) {
    error.value = errorText(e)
  } finally {
    busy.value = false
  }
}
function again() {
  if (lastBlob) save(lastBlob)
}
</script>

<template>
  <TaskCard v-if="step === 'confirm'" :kicker="t('settings.accountData')" :title="t('settings.exportHeading')" :lede="t('settings.exportLede')">
    <UiBanner v-if="error" tone="error">{{ error }}</UiBanner>
    <template #actions>
      <UiButton :loading="busy" @click="submit">{{ t('settings.downloadCopy') }}</UiButton>
      <UiButton tone="secondary" to="/app/settings">{{ t('common.cancel') }}</UiButton>
    </template>
  </TaskCard>

  <TaskCard v-else :kicker="t('settings.accountData')" :title="t('recordings.sentTitle')" :lede="t('settings.exportSentLede')">
    <p class="export-page__file" dir="ltr">{{ FILE }}</p>
    <template #actions>
      <UiButton to="/app/settings">{{ t('settings.backToSettings') }}</UiButton>
      <UiButton tone="secondary" @click="again">{{ t('settings.downloadAgain') }}</UiButton>
    </template>
  </TaskCard>
</template>
