<script setup lang="ts">
/**
 * Feature 004 (Figma L2 `277:511`): the link status in the reading masthead — a dot and a label that opens the
 * Connect phone panel. A badge shows a waiting request. Status changes are announced politely and never move focus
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
  <button type="button" class="link-indicator" :class="`link-indicator--${tone}`" :aria-expanded="expanded" @click="$emit('open')">
    <span class="link-indicator__dot" aria-hidden="true" />
    <span class="link-indicator__label" aria-live="polite">{{ t(`link.status.${status}`) }}</span>
    <span v-if="badge" class="link-indicator__badge" aria-hidden="true" />
  </button>
</template>
