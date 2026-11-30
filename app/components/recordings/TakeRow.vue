<script setup lang="ts">
/** Phone (6:103): one take in the "All recordings" list — kind badge, script title, its line, "…" and Storage status. */
import type { TakeMeta } from '~/services/takes'

defineProps<{ take: TakeMeta; openScript?: boolean }>()
const { t, meta } = useTakeLine()
</script>

<template>
  <li>
    <NuxtLink :to="`/app/recordings/${take.id}`" class="rec-list__row">
      <span class="rec-list__kind" :class="`rec-list__kind--${take.kind}`"><UiGlyph :name="take.kind === 'video' ? 'video' : 'mic'" :size="20" /></span>
      <span class="rec-list__row-text">
        <b dir="auto">{{ take.scriptTitle }}<span v-if="take.starred" class="rec-list__star">{{ t('recordings.best') }}</span></b>
        <small>{{ meta(take) }}</small>
      </span>
    </NuxtLink>
    <TakeActionsMenu class="rec-list__more-at rec-list__more-at--row" :take="take" :open-script="openScript" />
    <TakeStorageStatus class="rec-list__row-status" :take="take" actions />
  </li>
</template>
