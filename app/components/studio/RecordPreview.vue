<script setup lang="ts">
/**
 * Recording studio preview column: the viewfinder (or sound check) and the script being recorded. Spec 011: with the
 * screen shared, the viewfinder shows the merged picture exactly as it will be recorded (not mirrored).
 * Styles: pages/record.css.
 */
import type { MediaKind } from '~/composables/useMediaDevices'

const props = defineProps<{ kind: MediaKind; stream: MediaStream | null; level: number; history: number[]; title?: string; loading: boolean; composite?: MediaStream | null }>()
const { t } = useI18n()
</script>

<template>
  <div class="rec-page__preview">
    <Viewfinder
      class="rec-page__vf"
      :kind="props.composite ? 'video' : kind"
      :stream="props.composite ?? stream"
      :mirror="!props.composite"
      :level="level"
      :history="history"
    />
    <div class="rec-page__script">
      <span class="rec-page__script-name"><UiGlyph name="file" :size="20" /><UiSkeleton v-if="loading" h="18px" w="180px" r="4px" inline /><span v-else dir="auto">{{ title }}</span></span>
      <NuxtLink to="/app/scripts" class="rec-page__link rec-page__link--sm">{{ t('studio.changeScript') }}</NuxtLink>
    </div>
  </div>
</template>
