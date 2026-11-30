<script setup lang="ts">
/** Take review: the script's other takes under the player (shown when there is more than one). Styles: pages/take.css. */
import type { TakeMeta } from '~/services/takes'

defineProps<{ takes: TakeMeta[]; current: string }>()
const { t } = useI18n()
const num = useTakeNumber()
</script>

<template>
  <div class="take-page__takes">
    <p class="take-page__takes-label">{{ t('recordings.takes') }}</p>
    <div class="take-page__take-list">
      <NuxtLink
        v-for="s in takes"
        :key="s.id"
        :to="`/app/recordings/${s.id}`"
        :aria-current="s.id === current ? 'page' : undefined"
        class="take-page__take"
        replace
      >
        <b class="take-page__take-name">{{ t('recordings.take', { n: num(s.number) }) }}<span v-if="s.starred" class="take-page__star take-page__star--sm">{{ t('recordings.best') }}</span></b>
        <small class="take-page__take-time" dir="ltr">{{ formatDuration(s.durationMs) }}</small>
      </NuxtLink>
    </div>
  </div>
</template>
