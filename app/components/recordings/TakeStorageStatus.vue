<script setup lang="ts">
/**
 * Where a take is (R2-7 `262:1018`, release-1 "Storage status" component 5:180 variants): On this device · Waiting to
 * upload · Uploading N% · In Google Drive · In Drive only · Backup failed · reason (with Retry) · Not reachable.
 * Drive states carry the Drive mark; uploading draws a progress ring around it (and, with `detailed`, a bar with the
 * bytes sent). With linked storage and sync on, a device-only take offers "نسخ إلى Drive". A failure never touches
 * the device copy.
 */
import type { TakeMeta } from '~/services/takes'
import { takePlace } from '~/utils/storage'

const props = defineProps<{ take: TakeMeta; actions?: boolean; detailed?: boolean }>()
const { t, locale } = useI18n()
const uploads = useUploadsStore()
const storage = useStorageStore()

const entry = computed(() => uploads.entries[props.take.id])
const info = computed(() => takePlace(props.take, entry.value))
const place = computed(() => info.value.place)
const percent = computed(() => info.value.percent ?? 0)

const label = computed(() => {
  if (place.value === 'uploading') return t('uploads.uploading', { n: percent.value })
  return t(`uploads.place.${place.value}`)
})
const note = computed(() => {
  const i = info.value
  if (i.error && (i.place === 'failed' || i.place === 'waiting')) return t(`uploads.reason.${i.error}`)
  if (i.place === 'uploading' && props.detailed && entry.value?.total) {
    return t('uploads.bytes', { sent: formatBytes(entry.value.sent, locale.value), total: formatBytes(entry.value.total, locale.value) })
  }
  return ''
})
const tone = computed(() => {
  switch (place.value) {
    case 'drive':
    case 'driveOnly': return 'ok'
    case 'failed':
    case 'unreachable': return 'bad'
    case 'waiting':
    case 'uploading': return 'busy'
    default: return 'plain'
  }
})

/** Ring around the mark: r = 14.5 in a 32 box. */
const CIRC = 2 * Math.PI * 14.5
const dash = computed(() => `${(CIRC * percent.value) / 100} ${CIRC}`)

const canCopy = computed(() => props.actions && place.value === 'device' && storage.linked && storage.syncMode !== 'off')
const fixLink = computed(() => {
  const e = info.value.error
  if (e === 'storage_full') return { to: '/app/settings/storage#space', text: t('uploads.seeSpace') }
  if (e === 'storage_not_linked') return { to: '/app/settings/storage', text: t('uploads.openStorage') }
  return null
})
const driveUrl = computed(() => {
  const id = props.take.remote?.providerFileId
  return id && (place.value === 'drive' || place.value === 'driveOnly') ? `https://drive.google.com/file/d/${encodeURIComponent(id)}/view` : null
})
</script>

<template>
  <div class="take-status" :class="[`take-status--${tone}`, { 'take-status--detailed': detailed }]">
    <span class="take-status__mark" :class="`take-status__mark--${place}`">
      <svg v-if="tone === 'busy'" class="take-status__ring" viewBox="0 0 32 32" aria-hidden="true">
        <circle class="take-status__track" cx="16" cy="16" r="14.5" />
        <circle v-if="place === 'uploading'" class="take-status__fill" cx="16" cy="16" r="14.5" :stroke-dasharray="dash" />
      </svg>
      <UiGlyph v-if="place === 'device'" name="file" :size="15" />
      <DriveMark v-else :size="15" :mono="tone === 'bad'" />
      <span v-if="tone === 'ok'" class="take-status__dot take-status__dot--ok" aria-hidden="true"><UiGlyph name="check" :size="9" /></span>
      <span v-else-if="tone === 'bad'" class="take-status__dot take-status__dot--bad" aria-hidden="true">!</span>
    </span>

    <span class="take-status__text" role="status">
      <b class="take-status__label">{{ label }}</b>
      <small v-if="note" class="take-status__note">{{ note }}</small>
    </span>

    <span v-if="actions" class="take-status__actions ui-actions ui-actions--inline ui-actions--center">
      <button v-if="canCopy" type="button" class="take-status__act" @click="uploads.enqueue(take.id)">
        <DriveMark :size="13" />{{ t('uploads.copy') }}
      </button>
      <button v-if="place === 'failed' && !take.driveOnly" type="button" class="take-status__act" @click="uploads.retry(take.id)">{{ t('common.retry') }}</button>
      <NuxtLink v-if="place === 'failed' && fixLink" :to="fixLink.to" class="take-status__act">{{ fixLink.text }}</NuxtLink>
      <a v-if="driveUrl" :href="driveUrl" target="_blank" rel="noopener" class="take-status__act take-status__act--quiet">{{ t('uploads.openInDrive') }}</a>
    </span>

    <span v-if="detailed && place === 'uploading'" class="take-status__bar" aria-hidden="true"><i class="take-status__bar-fill" :style="{ inlineSize: `${percent}%` }" /></span>
  </div>
</template>
