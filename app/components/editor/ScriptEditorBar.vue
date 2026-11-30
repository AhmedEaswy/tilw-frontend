<script setup lang="ts">
/**
 * Script editor top row (6:19 / 6:21): back to scripts, then the save-status chip (default slot) and the script tabs.
 * Shared by the loading skeleton and the editor. Styles: pages/script-editor.css (`.script-page__bar*`).
 */
defineProps<{ scriptId: string }>()
const { t } = useI18n()
</script>

<template>
  <div class="script-page__bar">
    <NuxtLink to="/app/scripts" class="script-page__back">
      <UiGlyph class="script-page__back-icon" name="back" :size="22" />
      <span class="script-page__back-label">{{ t('library.backToScripts') }}</span>
    </NuxtLink>
    <div class="script-page__bar-end">
      <slot />
      <ScriptTabs :script-id="scriptId" current="script" />
    </div>
  </div>
</template>
