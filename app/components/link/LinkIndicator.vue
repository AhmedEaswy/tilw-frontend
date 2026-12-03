<script setup lang="ts">
/**
 * Feature 004 (Figma L2 `277:511`): the link status in the reading masthead — a phone icon with a
 * coloured dot that opens the Connect phone panel; the status in words is its name and tooltip. A badge shows a waiting request. Status changes are announced politely and never move focus
 * or resize anything on the reading surface (principle V).
 */
import type { LinkStatus } from '~/services/link/host'

const props = defineProps<{ status: LinkStatus; badge?: boolean; expanded?: boolean }>()
defineEmits<{ open: [] }>()
const { t } = useI18n()

const tone = computed(() => {
  switch (props.status) {
    case 'connected': return 'ok'
    case 'waiting':
    case 'starting':
    case 'partnerOffline': return 'wait'
    default: return 'off'
  }
})
</script>

<template>
  <button type="button" class="tool-group__btn link-indicator" :class="`link-indicator--${tone}`" :title="t(`link.status.${status}`)" :aria-expanded="expanded" @click="$emit('open')">
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6.5" y="2.5" width="11" height="19" rx="2.5" /><path d="M10.5 18.5h3" /></svg>
    <span class="link-indicator__dot" aria-hidden="true" />
    <span class="sr-only" aria-live="polite">{{ t(`link.status.${status}`) }}</span>
    <span v-if="badge" class="link-indicator__badge" aria-hidden="true" />
  </button>
</template>
