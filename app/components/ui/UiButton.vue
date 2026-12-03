<script setup lang="ts">
/**
 * Figma "Action" (3:32). Tones: primary (main action), secondary, dark, cue (accent on the reading stage),
 * ghost (tertiary). Renders a NuxtLink when `to` is set.
 */
import type { RouteLocationRaw } from 'vue-router'
import type { GlyphName } from './UiGlyph.vue'

const props = withDefaults(
  defineProps<{
    tone?: 'primary' | 'secondary' | 'dark' | 'cue' | 'ghost' | 'danger'
    to?: RouteLocationRaw
    type?: 'button' | 'submit'
    disabled?: boolean
    loading?: boolean
    block?: boolean
    size?: 'md' | 'sm'
    icon?: GlyphName
    /** Glyph after the label (auth frames put the forward arrow there). */
    iconEnd?: GlyphName
  }>(),
  { tone: 'primary', type: 'button', size: 'md' },
)

const tag = computed(() => (props.to && !props.disabled ? resolveComponent('NuxtLink') : 'button'))
</script>

<template>
  <component
    :is="tag"
    :to="to"
    :type="to ? undefined : type"
    :disabled="to ? undefined : disabled || loading"
    :aria-busy="loading || undefined"
    class="ui-btn"
    :class="[`ui-btn--${tone}`, { 'ui-btn--sm': size === 'sm', 'ui-btn--block': block, 'is-loading': loading }]"
  >
    <UiGlyph v-if="icon" :name="icon" :size="size === 'sm' ? 18 : 20" />
    <span class="ui-btn__label"><slot /></span>
    <UiGlyph v-if="iconEnd" :name="iconEnd" :size="18" />
    <!-- The writing loop takes the label's place; the label keeps the width and stays readable to screen readers. -->
    <LogoMotion v-if="loading" class="ui-btn__loader" motion="load" surface="current" :width="size === 'sm' ? 22 : 26" />
  </component>
</template>
