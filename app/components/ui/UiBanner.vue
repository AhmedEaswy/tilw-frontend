<script setup lang="ts">
/** Inline status message (Figma "Feedback at the point of action", 6:118). */
withDefaults(defineProps<{ tone?: 'info' | 'success' | 'error' | 'warning' }>(), { tone: 'info' })
</script>

<template>
  <div class="ui-banner" :class="`ui-banner--${tone}`" :role="tone === 'error' ? 'alert' : 'status'">
    <UiGlyph :name="tone === 'success' ? 'check' : tone === 'error' ? 'close' : 'clock'" :size="20" />
    <div class="ui-banner__txt"><slot /></div>
    <div v-if="$slots.action" class="ui-banner__action"><slot name="action" /></div>
  </div>
</template>
