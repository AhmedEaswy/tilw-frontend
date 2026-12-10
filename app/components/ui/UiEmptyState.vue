<script setup lang="ts">
/**
 * Centered empty state (Figma 6:22 empty library, 6:77 recordings first visit; empty-states samples 2026-12).
 * `motion` puts the moving logo on top in place of an icon: its dots are eyes that look, sleep, write… to match the
 * state. `compact` is the size for dialogs and drawers. The `demo` slot holds a small picture of how the place fills.
 */
import type { GlyphName } from './UiGlyph.vue'
import type { LogoMotionName } from '~/utils/logoMotion'

const props = defineProps<{ title: string; text?: string; icon?: GlyphName; motion?: LogoMotionName; compact?: boolean; surface?: 'light' | 'stage' }>()
/** One-off motions play again after a rest; the looping ones (load, sleep, talk) never stop. */
const every = computed(() => (props.motion && ['pen', 'drop', 'blink', 'glass'].includes(props.motion) ? 5 : 0))
</script>

<template>
  <section class="ui-empty" :class="{ 'ui-empty--compact': compact }">
    <LogoMotion v-if="motion" class="ui-empty__mark" :motion="motion" :hover="motion === 'blink' ? 'blink' : undefined" :surface="surface ?? 'light'" :width="compact ? 54 : 67" :every="every" :erase="motion === 'pen'" />
    <span v-else-if="icon" class="ui-empty__icon"><UiGlyph :name="icon" :size="28" /></span>
    <h2 class="ui-empty__title">{{ title }}</h2>
    <p v-if="text" class="ui-empty__text">{{ text }}</p>
    <div v-if="$slots.demo" class="ui-empty__demo" aria-hidden="true"><slot name="demo" /></div>
    <div v-if="$slots.default" class="ui-empty__actions"><slot /></div>
  </section>
</template>
