<script setup lang="ts">
/**
 * Desktop (6:74): one script's takes — a card for the newest take (length badge on the cover, sync status and "…" at the
 * card's bottom end),
 * then the older takes as a sideways strip of chips (TakeChipStrip), so every script keeps the same height.
 */
import type { TakeMeta } from '~/services/takes'

const props = defineProps<{ takes: TakeMeta[]; openScript?: boolean }>()
const { t, num } = useTakeLine()
const head = computed(() => props.takes[0]!)
const older = computed(() => props.takes.slice(1))
</script>

<template>
  <section class="rec-list__group">
    <div class="rec-list__card-wrap">
      <NuxtLink :to="`/app/recordings/${head.id}`" class="rec-list__card ui-card ui-card--clip">
        <span class="rec-list__media">
          <TakeCover class="rec-list__cover" :take="head" />
          <span class="rec-list__length"><bdi dir="ltr">{{ formatDuration(head.durationMs) }}</bdi></span>
        </span>
        <span class="rec-list__card-text">
          <b dir="auto">{{ head.scriptTitle }}</b>
          <small><template v-if="!head.driveOnly">{{ t('recordings.take', { n: num(head.number) }) }}</template><span v-if="head.starred" class="rec-list__star">{{ t('recordings.best') }}</span></small>
        </span>
      </NuxtLink>
      <!-- The card's bottom end: where the take is (sync status), then its "…" menu. -->
      <div class="rec-list__card-foot">
        <TakeStorageStatus class="rec-list__card-status" :take="head" actions />
        <TakeActionsMenu :take="head" :open-script="openScript" />
      </div>
    </div>
    <TakeChipStrip v-if="older.length" :takes="older" />
  </section>
</template>
