<script setup lang="ts">
/** Phone (6:103): the newest take as a stage-coloured card with its "…" menu, then where it is (Storage status). */
import type { TakeMeta } from '~/services/takes'

defineProps<{ take: TakeMeta; openScript?: boolean }>()
const { t, meta } = useTakeLine()
</script>

<template>
  <div class="rec-list__feature-wrap">
  <NuxtLink :to="`/app/recordings/${take.id}`" class="rec-list__feature">
    <TakeCover class="rec-list__feature-cover" :take="take" :bars="14" />
    <span class="rec-list__feature-text">
      <b dir="auto">{{ take.scriptTitle }}<span v-if="take.starred" class="rec-list__star">{{ t('recordings.best') }}</span></b>
      <small>{{ meta(take) }}</small>
      <span class="rec-list__feature-btn">{{ t('recordings.review') }}</span>
    </span>
  </NuxtLink>
  <TakeActionsMenu class="rec-list__more-at rec-list__more-at--stage" :take="take" :open-script="openScript" />
  </div>
  <TakeStorageStatus class="rec-list__feature-status" :take="take" actions />
</template>
