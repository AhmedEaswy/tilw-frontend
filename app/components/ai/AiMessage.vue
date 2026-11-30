<script setup lang="ts">
/**
 * Feature 005: one AI message card (A2 messages board `294:416`): a coloured start edge, title, text and actions.
 * Used in the format drawer and the speech dialogs for refusals, failures and the negative balance.
 */
withDefaults(defineProps<{ title: string; text?: string; tone?: 'warning' | 'error' | 'info' }>(), { tone: 'warning' })
</script>

<template>
  <div class="ai-msg" :class="`ai-msg--${tone}`" :role="tone === 'error' ? 'alert' : 'status'">
    <b class="ai-msg__title">{{ title }}</b>
    <p v-if="text" class="ai-msg__text">{{ text }}</p>
    <slot />
    <div v-if="$slots.actions" class="ai-msg__actions ui-actions ui-actions--stack ui-actions--gap-8"><slot name="actions" /></div>
  </div>
</template>
