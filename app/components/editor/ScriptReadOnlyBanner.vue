<script setup lang="ts">
/**
 * Release 2 (R2-3): the script is read-only over the plan's active-scripts limit. Offers the upgrade (when available)
 * and archiving from the library. Styles: pages/script-editor.css (`.script-page__ro*`).
 */
const { t } = useI18n()
const plan = usePlanStore()
const upgrade = useUpgrade()
const text = computed(() => {
  const active = plan.my?.limits.find(l => l.key === 'scripts.max_active')
  return typeof active?.value === 'number' && typeof active.usage === 'number'
    ? t('limits.readOnlyText', { n: active.usage, max: active.value })
    : t('limits.readOnlyTextShort')
})
</script>

<template>
  <UiBanner tone="warning" class="script-page__ro">
    <b>{{ t('limits.readOnlyTitle') }}</b>
    <span>{{ text }}</span>
    <template #action>
      <span class="script-page__ro-acts">
        <UiButton v-if="!plan.isPro && upgrade.available.value" size="sm" @click="upgrade.open()">{{ t('upgrade.cta') }}</UiButton>
        <UiButton size="sm" tone="secondary" to="/app/scripts">{{ t('limits.dialog.archive') }}</UiButton>
      </span>
    </template>
  </UiBanner>
</template>
