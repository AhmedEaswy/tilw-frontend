<script setup lang="ts">
/**
 * One quiet line for an empty place inside a card or panel (settings, admin tables, pickers): the small moving logo,
 * the text, and an optional action in the default slot. `centered` stacks it for a table body or a picker.
 */
import type { LogoMotionName } from '~/utils/logoMotion'

const props = defineProps<{ text: string; motion?: LogoMotionName; centered?: boolean; surface?: 'light' | 'stage'; bare?: boolean }>()
const every = computed(() => (['pen', 'drop', 'blink', 'glass'].includes(props.motion ?? 'blink') ? 6 : 0))
</script>

<template>
  <div class="ui-empty-line" :class="{ 'ui-empty-line--centered': centered, 'ui-empty-line--stage': surface === 'stage', 'ui-empty-line--bare': bare }">
    <LogoMotion class="ui-empty-line__mark" :motion="motion ?? 'blink'" :surface="surface ?? 'light'" :width="centered ? 40 : 28" :every="every" />
    <p class="ui-empty-line__text">{{ text }}</p>
    <div v-if="$slots.default" class="ui-empty-line__action"><slot /></div>
  </div>
</template>
