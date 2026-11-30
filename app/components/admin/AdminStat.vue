<script setup lang="ts">
/** Feature 006 (component `Admin / Stat tile` 306:156): a label, a big value and a note. */
defineProps<{ label: string; value: string | number; note?: string }>()
</script>

<template>
  <div class="adm-stat">
    <span class="adm-stat__label">{{ label }}</span>
    <strong class="adm-stat__value adm-ltr">{{ value }}</strong>
    <span v-if="note" class="adm-stat__note">{{ note }}</span>
  </div>
</template>
