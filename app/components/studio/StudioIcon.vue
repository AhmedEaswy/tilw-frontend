<script setup lang="ts">
/**
 * Spec 011: line icons the shared glyph set doesn't have (screen, speaker, eye, attach / detach, the bar's grip and
 * resize corner). Drawn inline in currentColor so they also work inside the floating window, whose document is separate.
 */
export type StudioIconName = 'screen' | 'speaker' | 'eye' | 'attach' | 'detach' | 'grip' | 'resize' | 'camera' | 'mic' | 'stop' | 'pause' | 'dot'

withDefaults(defineProps<{ name: StudioIconName; size?: number }>(), { size: 18 })
</script>

<template>
  <svg
    class="studio-icon"
    :width="size"
    :height="size"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    stroke-width="2"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-if="name === 'screen'"><rect x="3" y="4" width="18" height="12" rx="2" /><path d="M8 20h8M12 16v4" /></template>
    <template v-else-if="name === 'speaker'"><path d="M4 9h4l5-4v14l-5-4H4z" /><path d="M17 9a4 4 0 0 1 0 6" /></template>
    <template v-else-if="name === 'eye'"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></template>
    <template v-else-if="name === 'attach'"><rect x="3" y="3" width="18" height="11" rx="2" /><path d="M12 14v4M8 21h8M9 8.5h6" /></template>
    <template v-else-if="name === 'detach'"><rect x="3" y="3" width="11" height="9" rx="2" /><rect x="10" y="12" width="11" height="9" rx="2" /></template>
    <template v-else-if="name === 'camera'"><rect x="3" y="6" width="13" height="12" rx="2" /><path d="M16 10l5-3v10l-5-3z" /></template>
    <template v-else-if="name === 'mic'"><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11a7 7 0 0 0 14 0M12 18v3" /></template>
    <template v-else-if="name === 'pause'"><path d="M9 6v12M15 6v12" stroke-width="2.6" /></template>
    <template v-else-if="name === 'stop'"><rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor" stroke="none" /></template>
    <template v-else-if="name === 'dot'"><circle cx="12" cy="12" r="5" fill="currentColor" stroke="none" /></template>
    <template v-else-if="name === 'grip'"><g fill="currentColor" stroke="none"><circle cx="9" cy="6" r="1.6" /><circle cx="15" cy="6" r="1.6" /><circle cx="9" cy="12" r="1.6" /><circle cx="15" cy="12" r="1.6" /><circle cx="9" cy="18" r="1.6" /><circle cx="15" cy="18" r="1.6" /></g></template>
    <template v-else-if="name === 'resize'"><path d="M20 10v10H10" /><path d="M20 20L13 13" /></template>
  </svg>
</template>
