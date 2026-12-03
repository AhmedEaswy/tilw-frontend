<script setup lang="ts">
/**
 * A person's avatar in the project identity: the first letter of their name on the stage navy, under the two diamonds
 * of the tilw signature. `paid` adds a ring and a "PRO" tag (decorative: the host names the plan in text).
 */
const props = withDefaults(defineProps<{ name?: string | null; size?: number; paid?: boolean }>(), { name: '', size: 38 })
const initial = computed(() => props.name?.trim().charAt(0) || '·')
</script>

<template>
  <span class="brand-avatar" :class="{ 'brand-avatar--paid': paid }" :style="{ '--avatar-size': `${size}px` }" aria-hidden="true">
    <span class="brand-avatar__dots"><i class="brand-avatar__dot" /><i class="brand-avatar__dot" /></span>
    <span class="brand-avatar__letter">{{ initial }}</span>
    <span v-if="paid" class="brand-avatar__tag" dir="ltr" data-testid="avatar-paid-mark">PRO</span>
  </span>
</template>
