<script setup lang="ts">
/**
 * Desktop (6:74): one script's takes — a card for the newest take (its sync status and "…" at the card's bottom end),
 * then the older takes listed under it.
 */
import type { TakeMeta } from '~/services/takes'

const props = defineProps<{ takes: TakeMeta[]; openScript?: boolean }>()
const { t, num, kindLabel, meta } = useTakeLine()
const head = computed(() => props.takes[0]!)
const older = computed(() => props.takes.slice(1))
</script>

<template>
  <section class="rec-list__group">
    <div class="rec-list__card-wrap">
    <NuxtLink :to="`/app/recordings/${head.id}`" class="rec-list__card ui-card ui-card--clip">
      <TakeCover class="rec-list__cover" :take="head" />
      <span class="rec-list__card-text">
        <b dir="auto">{{ head.scriptTitle }}</b>
        <small>{{ meta(head) }}<span v-if="head.starred" class="rec-list__star">{{ t('recordings.best') }}</span></small>
      </span>
    </NuxtLink>
    <!-- The card's bottom end: where the take is (sync status), then its "…" menu. -->
    <div class="rec-list__card-foot">
      <TakeStorageStatus class="rec-list__card-status" :take="head" actions />
      <TakeActionsMenu :take="head" :open-script="openScript" />
    </div>
    </div>
    <template v-for="take in older" :key="take.id">
      <div class="rec-list__older-wrap">
      <NuxtLink :to="`/app/recordings/${take.id}`" class="rec-list__older">
        <b>{{ take.driveOnly ? take.scriptTitle : t('recordings.take', { n: num(take.number) }) }}<template v-if="take.label">  ·  {{ take.label }}</template><span v-if="take.starred" class="rec-list__star">{{ t('recordings.best') }}</span></b>
        <small>{{ kindLabel(take.kind) }}  ·  {{ formatDuration(take.durationMs) }}</small>
      </NuxtLink>
      <TakeActionsMenu class="rec-list__more-at rec-list__more-at--row" :take="take" :open-script="openScript" />
      </div>
      <TakeStorageStatus class="rec-list__older-status" :take="take" actions />
    </template>
  </section>
</template>
