<script setup lang="ts">
/**
 * The shown takes (newest first), grouped by script: a card for each script's newest take with its other takes as a
 * strip of chips under it (TakeGroup). The same on desktop (6:74) and phones, where the cards stack in one column.
 */
import type { TakeMeta } from '~/services/takes'

const props = defineProps<{ takes: readonly TakeMeta[]; scriptId?: string }>()
const groups = useTakeGroups(() => props.takes)
</script>

<template>
  <div class="rec-list__grid">
    <TakeGroup v-for="group in groups" :key="group[0]!.scriptId" :takes="group" :open-script="!scriptId" />
  </div>
</template>
