<script setup lang="ts">
/**
 * The shown takes (newest first). Phone (6:103): the newest take as a feature card, then every other take in one
 * list. Desktop (6:74): takes grouped by script, a card for each script's newest take with older takes under it.
 */
import type { TakeMeta } from '~/services/takes'

const props = defineProps<{ takes: readonly TakeMeta[]; phone: boolean; scriptId?: string }>()
const { t } = useI18n()
const groups = useTakeGroups(() => props.takes)
const latest = computed(() => props.takes[0] ?? null)
const rest = computed(() => props.takes.slice(1))
</script>

<template>
  <template v-if="phone && latest">
    <TakeFeatureCard :take="latest" :open-script="!scriptId" />
    <h2 v-if="takes.length > 1" class="rec-list__all">{{ t('recordings.all') }}</h2>
    <ul v-if="takes.length > 1" class="rec-list__rows">
      <TakeRow v-for="take in rest" :key="take.id" :take="take" :open-script="!scriptId" />
    </ul>
  </template>

  <div v-else class="rec-list__grid">
    <TakeGroup v-for="group in groups" :key="group[0]!.scriptId" :takes="group" :open-script="!scriptId" />
  </div>
</template>
