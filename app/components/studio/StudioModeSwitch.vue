<script setup lang="ts">
/**
 * Train or record: the switch in the middle of both pages' headers. Links, not tabs, since each is its own page; they
 * replace each other in the history so Back still leaves to where the person came from.
 */
const props = defineProps<{ scriptId: string; current: 'rehearse' | 'record'; surface?: 'light' | 'stage' }>()
const { t } = useI18n()
const go = useModeTransition()
const modes = computed(() => [
  { key: 'rehearse', label: t('reader.title') },
  { key: 'record', label: t('studio.modeRecord') },
].map(m => ({ ...m, to: `/app/scripts/${props.scriptId}/${m.key}` })))

/** Runs before NuxtLink's own click. New-tab clicks (Ctrl, middle button…) are left to the browser. */
function onClick(e: MouseEvent, to: string, key: string) {
  if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return
  e.preventDefault()
  if (key !== props.current) void go(to)
}
</script>

<template>
  <nav class="mode-switch" :class="`mode-switch--${surface ?? 'stage'}`" :aria-label="t('studio.modes')">
    <NuxtLink v-for="m in modes" :key="m.key" :to="m.to" replace class="mode-switch__item" :aria-current="m.key === current ? 'page' : undefined" :data-testid="`mode-${m.key}`" @click.capture="onClick($event, m.to, m.key)">{{ m.label }}</NuxtLink>
  </nav>
</template>
