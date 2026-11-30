<script setup lang="ts">
/**
 * A load that failed, with Retry: the error banner the settings screens show in place of their content.
 *
 *   <UiErrorBanner :error="credits.error.value" @retry="credits.reload" />
 *
 * Lists use UiListState's error state instead.
 */
defineProps<{ error: unknown }>()
const emit = defineEmits<{ retry: [] }>()
const { t } = useI18n()
const errorText = useErrorText()
</script>

<template>
  <UiBanner tone="error">
    {{ errorText(error) }}
    <template #action><UiButton size="sm" tone="secondary" @click="emit('retry')">{{ t('common.retry') }}</UiButton></template>
  </UiBanner>
</template>
