<script setup lang="ts">
/** Says that dictation and follow my voice work in Chrome, Edge or Safari (useVoiceBrowserAlert). */
const { t } = useI18n()
const alert = useVoiceBrowserAlert()
</script>

<template>
  <UiDialog v-model:open="alert.isOpen.value" :title="t('ai.dictate.browserAlertTitle')" data-testid="voice-browser-alert">
    <p>{{ t('ai.dictate.browserAlert') }}</p>
    <template #actions>
      <UiButton @click="alert.close()">{{ t('common.close') }}</UiButton>
    </template>
  </UiDialog>
</template>
