<script setup lang="ts">
/**
 * Recording studio dialogs: permission help (6:78, G12) and a take that could not be saved, offered as a download (6:48).
 * Styles: pages/record.css (`.rec-page__steps`).
 */
defineProps<{ helpNote: string; unsaved: boolean }>()
const helpOpen = defineModel<boolean>('helpOpen', { required: true })
const emit = defineEmits<{ retry: []; download: [] }>()
const { t } = useI18n()
function retry() {
  helpOpen.value = false
  emit('retry')
}
</script>

<template>
  <UiDialog v-model:open="helpOpen" :title="t('studio.helpTitle')">
    <ol class="rec-page__steps">
      <li>{{ t('studio.helpStep1') }}</li>
      <li>{{ t('studio.helpStep2') }}</li>
      <li>{{ t('studio.helpStep3') }}</li>
    </ol>
    <p>{{ helpNote }}</p>
    <template #actions>
      <UiButton @click="retry">{{ t('studio.retry') }}</UiButton>
      <UiButton tone="secondary" @click="helpOpen = false">{{ t('library.back') }}</UiButton>
    </template>
  </UiDialog>

  <UiDialog :open="unsaved" :title="t('studio.saveFailedTitle')" :dismissible="false">
    <p>{{ t('studio.saveFailed') }}</p>
    <template #actions>
      <UiButton icon="download" @click="emit('download')">{{ t('studio.downloadNow') }}</UiButton>
    </template>
  </UiDialog>
</template>
