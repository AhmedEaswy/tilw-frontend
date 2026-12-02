<script setup lang="ts">
/** Centered empty state (Figma 6:22 empty library, 6:77 recordings first visit). */
import type { GlyphName } from './UiGlyph.vue'

defineProps<{ title: string; text?: string; icon?: GlyphName }>()
</script>

<template>
  <section class="ui-empty">
    <span v-if="icon" class="ui-empty__icon"><UiGlyph :name="icon" :size="28" /></span>
    <h2 class="ui-empty__title">{{ title }}</h2>
    <p v-if="text" class="ui-empty__text">{{ text }}</p>
    <div v-if="$slots.default" class="ui-empty__actions"><slot /></div>
  </section>
</template>
