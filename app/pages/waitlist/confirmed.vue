<script setup lang="ts">
/** Waitlist · confirmed (6:64). Shows the email that just joined; sends people back if they land here directly. T023. */
definePageMeta({ layout: 'auth', authPhoto: 'glass' })
const { t } = useI18n()
useHead({ title: () => `${t('waitlist.doneTitle')} · tilwprompter` })

const joined = useWaitlistEmail()
onMounted(() => {
  if (!joined.value) navigateTo('/waitlist', { replace: true })
})
</script>

<template>
  <div class="waitlist-done">
    <AuthHeading class="waitlist-done__heading" icon="mail-check" :title="t('waitlist.doneTitle')" :lede="t('waitlist.doneLede')" />
    <p v-if="joined" class="waitlist-done__email ltr">{{ joined }}</p>
    <UiButton to="/" block icon-end="play-small">{{ t('waitlist.tryPrompter') }}</UiButton>
  </div>
</template>
