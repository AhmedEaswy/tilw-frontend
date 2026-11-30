<script setup lang="ts">
/** Drive space (Google's figures) and the space Tilw takes use there (R2-6 `254:564`, FR-009). */
import type { StorageStatus } from '~/services/types'

const props = defineProps<{ quota: NonNullable<StorageStatus['quota']> }>()
const { t, locale } = useI18n()

const used = computed(() => formatBytes(props.quota.usedBytes, locale.value))
const total = computed(() => (props.quota.totalBytes ? formatBytes(props.quota.totalBytes, locale.value) : null))
const free = computed(() => (props.quota.totalBytes ? formatBytes(Math.max(0, props.quota.totalBytes - props.quota.usedBytes), locale.value) : null))
const ratio = computed(() => (props.quota.totalBytes ? Math.min(1, props.quota.usedBytes / props.quota.totalBytes) : null))
const full = computed(() => ratio.value !== null && ratio.value >= 0.98)
</script>

<template>
  <section id="space" class="space-meters" aria-labelledby="space-h">
    <h2 id="space-h" class="space-meters__title">{{ t('storage.spaceTitle') }}</h2>
    <div class="ui-meter">
      <div class="ui-meter__head space-meters__head">
        <span>{{ t('storage.driveSpace') }}</span>
        <span class="space-meters__value" :class="{ 'space-meters__value--full': full }">{{ total ? t('storage.usedOf', { used, total }) : used }}</span>
      </div>
      <div
        v-if="ratio !== null"
        class="ui-meter__bar"
        role="meter"
        :aria-label="t('storage.driveSpace')"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(ratio * 100)"
        :aria-valuetext="t('storage.usedOf', { used, total })"
      >
        <span class="ui-meter__fill" :class="{ 'space-meters__fill--full': full }" :style="{ inlineSize: `${Math.max(2, ratio * 100)}%` }" />
      </div>
      <small v-if="free" class="space-meters__note">{{ full ? t('storage.full') : t('storage.free', { free }) }}</small>
    </div>
    <div class="ui-meter">
      <div class="ui-meter__head space-meters__head">
        <span>{{ t('storage.tilwSpace') }}</span>
        <span class="space-meters__value">{{ formatBytes(quota.tilwBytes, locale) }}</span>
      </div>
      <small class="space-meters__note">{{ t('storage.tilwTakes', { n: quota.tilwTakes }) }}</small>
    </div>
  </section>
</template>
