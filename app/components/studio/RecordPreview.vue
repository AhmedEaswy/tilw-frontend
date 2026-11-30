<script setup lang="ts">
/** Recording studio preview column: the viewfinder (or sound check) and the script being recorded. Styles: pages/record.css. */
import type { MediaKind } from '~/composables/useMediaDevices'

defineProps<{ kind: MediaKind; stream: MediaStream | null; level: number; history: number[]; title?: string; loading: boolean }>()
const { t } = useI18n()
</script>

<template>
  <div class="rec-page__preview">
    <Viewfinder class="rec-page__vf" :kind="kind" :stream="stream" :level="level" :history="history" />
    <div class="rec-page__script">
      <span class="rec-page__script-name"><UiGlyph name="file" :size="20" /><UiSkeleton v-if="loading" h="18px" w="180px" r="4px" inline /><span v-else dir="auto">{{ title }}</span></span>
      <NuxtLink to="/app/scripts" class="rec-page__link rec-page__link--sm">{{ t('studio.changeScript') }}</NuxtLink>
    </div>
  </div>
</template>
