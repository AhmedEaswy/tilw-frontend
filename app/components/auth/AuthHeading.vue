<script setup lang="ts">
/**
 * Heading block of the auth frames: optional state tile (copper glyph on selected surface,
 * 6:63 / 6:101 / 6:102), title, and lede. With `peek`, the logo watching the password fields (LogoPeek) sits
 * above a centred title instead of a tile.
 */
import type { GlyphName } from '~/components/ui/UiGlyph.vue'

defineProps<{ title: string; lede?: string; icon?: GlyphName; peek?: boolean }>()
</script>

<template>
  <header class="auth-heading" :class="{ 'auth-heading--peek': peek }">
    <LogoPeek v-if="peek" class="auth-heading__peek" :width="72" />
    <span v-else-if="icon" class="auth-heading__tile" aria-hidden="true"><UiGlyph :name="icon" :size="26" /></span>
    <h1 class="auth-heading__title">{{ title }}</h1>
    <p v-if="lede" class="auth-heading__lede">{{ lede }}</p>
    <slot />
  </header>
</template>
