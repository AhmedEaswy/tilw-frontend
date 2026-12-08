<script setup lang="ts">
/** Feature 012: icons for the editor's Elements menu (20×20, drawn in currentColor). */
defineProps<{ name: 'elements' | 'bulleted' | 'numbered' | 'quote' | 'poem' | 'remove'; size?: number }>()
</script>

<template>
  <svg class="element-icon" :width="size ?? 18" :height="size ?? 18" viewBox="0 0 20 20" aria-hidden="true" focusable="false">
    <template v-if="name === 'elements'">
      <rect x="3" y="3" width="6" height="6" rx="1.5" />
      <rect x="11" y="3" width="6" height="6" rx="1.5" />
      <rect x="3" y="11" width="6" height="6" rx="1.5" />
      <rect x="11" y="11" width="6" height="6" rx="1.5" />
    </template>
    <template v-else-if="name === 'bulleted'">
      <circle class="element-icon__dot" cx="4.5" cy="5.5" r="1.4" />
      <circle class="element-icon__dot" cx="4.5" cy="10" r="1.4" />
      <circle class="element-icon__dot" cx="4.5" cy="14.5" r="1.4" />
      <path d="M8.5 5.5h8M8.5 10h8M8.5 14.5h8" />
    </template>
    <template v-else-if="name === 'numbered'">
      <path d="M3.5 3.8l1.2-.8v4.4" />
      <path d="M3 9.4c.3-.6 2.3-.8 2.2.4-.1.8-2.2 1.9-2.2 2.6h2.4" />
      <path d="M3 14.6c.6-.5 2.3-.4 2.2.5-.1.6-.9.7-1.2.7.4 0 1.4.2 1.3.9-.1.9-1.8 1-2.3.4" />
      <path d="M8.5 5.5h8M8.5 10.5h8M8.5 15.5h8" />
    </template>
    <template v-else-if="name === 'quote'">
      <path class="element-icon__bar" d="M4 3.5v13" />
      <path d="M8 6.5h8.5M8 10h8.5M8 13.5h5.5" />
    </template>
    <template v-else-if="name === 'poem'">
      <path d="M2.5 7h6M11.5 7h6M2.5 13h6M11.5 13h6" />
      <path d="M10 4.5v11" stroke-dasharray="1.5 1.8" />
    </template>
    <template v-else>
      <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
    </template>
  </svg>
</template>
