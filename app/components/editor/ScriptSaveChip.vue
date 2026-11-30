<script setup lang="ts">
/**
 * Script editor save status (`.ui-chip` + --muted / --error): a button back to the conflict view during a conflict,
 * the read-only chip over the plan limit (R2-3), otherwise the live save state. Styles: pages/script-editor.css.
 */
defineProps<{ saveState: string; readOnly: boolean; label: string }>()
defineEmits<{ review: [] }>()
</script>

<template>
  <button
    v-if="saveState === 'conflict'"
    type="button"
    class="ui-chip ui-chip--error script-page__chip script-page__chip--warn"
    @click="$emit('review')"
  >{{ label }}</button>
  <span
    v-else
    class="ui-chip script-page__chip"
    :class="readOnly
      ? 'ui-chip--muted script-page__chip--readonly'
      : {
        'ui-chip--muted': saveState === 'saving' || saveState === 'unsaved',
        'ui-chip--error': saveState === 'offline' || saveState === 'error',
      }"
    role="status"
  >{{ label }}</span>
</template>
