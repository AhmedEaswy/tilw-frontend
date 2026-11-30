<script setup lang="ts">
/** "Invite someone": an email address that is not necessarily on the waitlist. Sent by the API, never by this page. */

const open = defineModel<boolean>('open', { default: false })
const { t } = useI18n()
const invite = useInvite()
const { show } = useToast()
const errorText = useErrorText()

const email = ref('')
const error = ref('')

watch(open, (v) => {
  if (v) {
    email.value = ''
    error.value = ''
  }
})

async function submit() {
  error.value = ''
  const e = normalizeEmail(email.value)
  if (!isEmail(e)) {
    error.value = t('admin.invalidEmail')
    return
  }
  try {
    await invite.run(e)
    show(t('admin.toastInvited', { email: e }))
    open.value = false
  } catch (err) {
    error.value = errorText(err, { validation: t('admin.invalidEmail'), conflict: t('admin.alreadyMember') })
  }
}
</script>

<template>
  <UiDialog v-model:open="open" :title="t('admin.inviteTitle')">
    <form id="admin-invite" novalidate @submit.prevent="submit">
      <UiField v-model="email" type="email" ltr :label="t('admin.emailLabel')" placeholder="name@example.com" autocomplete="off" :error="error" autofocus />
    </form>
    <template #actions>
      <UiButton type="submit" form="admin-invite" :loading="invite.busy.value">{{ t('admin.send') }}</UiButton>
      <UiButton tone="secondary" @click="open = false">{{ t('common.cancel') }}</UiButton>
    </template>
  </UiDialog>
</template>
