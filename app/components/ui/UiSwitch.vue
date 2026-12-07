<script setup lang="ts">
/** Figma "Switch" (5:126): one binary setting; position and track fill show state. */
const model = defineModel<boolean>({ default: false })
defineProps<{ label: string; disabled?: boolean }>()
</script>

<template>
  <button type="button" role="switch" class="ui-switch" :aria-checked="model" :aria-label="label" :disabled="disabled" @click="model = !model">
    <span class="ui-switch__thumb" />
  </button>
</template>
