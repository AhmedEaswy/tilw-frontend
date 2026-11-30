<script setup lang="ts">
/**
 * Script / Recordings tabs at the end of a script's "Back to my scripts" row. Same small segmented look as the admin
 * dashboard's period tabs (`.adm-seg`): a quiet track, the current tab lifted on the white surface. They are links
 * (each view has its own address), so the current one is marked with aria-current.
 */
const props = defineProps<{ scriptId: string; current: 'script' | 'recordings' }>()
const { t } = useI18n()
const tabs = computed(() => [
  { key: 'script', to: `/app/scripts/${props.scriptId}`, label: t('scriptTabs.script') },
  { key: 'recordings', to: `/app/scripts/${props.scriptId}/recordings`, label: t('scriptTabs.recordings') },
])
</script>

<template>
  <nav class="ui-segbar script-tabs" :aria-label="t('scriptTabs.label')">
    <NuxtLink
      v-for="tab in tabs"
      :key="tab.key"
      :to="tab.to"
      :aria-current="tab.key === current ? 'page' : undefined"
      :data-testid="`script-tab-${tab.key}`"
    >{{ tab.label }}</NuxtLink>
  </nav>
</template>
