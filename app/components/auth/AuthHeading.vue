<script setup lang="ts">
/**
 * Heading block of the auth frames: optional state tile (copper glyph on selected surface,
 * 6:63 / 6:101 / 6:102), title, and lede.
 */
import type { GlyphName } from '~/components/ui/UiGlyph.vue'

defineProps<{ title: string; lede?: string; icon?: GlyphName }>()
</script>

<template>
  <header class="auth-heading">
    <span v-if="icon" class="auth-heading__tile" aria-hidden="true"><UiGlyph :name="icon" :size="26" /></span>
    <h1 class="auth-heading__title">{{ title }}</h1>
    <p v-if="lede" class="auth-heading__lede">{{ lede }}</p>
    <slot />
  </header>
</template>
