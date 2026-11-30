<script setup lang="ts">
/** Figma "Switch" (5:126): one binary setting; position and track fill show state. */
const model = defineModel<boolean>({ default: false })
defineProps<{ label: string }>()
</script>

<template>
  <button type="button" role="switch" class="ui-switch" :aria-checked="model" :aria-label="label" @click="model = !model">
    <span class="ui-switch__thumb" />
  </button>
</template>
