<script setup lang="ts">
/**
 * Take review side panel (6:46 / 6:58, phone 6:47 / 6:59): length and container, where the take is kept (R2-7),
 * download / back up / record another / captions, the sent state after a download (6:48 / 6:76), then archive (an
 * archived take: restore, or delete forever).
 * Marking the best take is the star button in TakeReview's title row.
 * Styles: pages/take.css (`.take-page__*`).
 */
import type { TakeMeta } from '~/services/takes'

const props = defineProps<{
  take: TakeMeta
  place: string
  busy: boolean
  canBackUp: boolean
  endedNote: string
  /** Captions are offered only with speech to text on the plan (feature 005). */
  captions: boolean
}>()
const downloaded = defineModel<boolean>('downloaded', { required: true })
defineEmits<{ download: []; backUp: []; captions: []; archive: []; delete: [] }>()
const { t } = useI18n()
const container = computed(() => containerLabel(props.take.mimeType))
const kindLabel = computed(() => (props.take.kind === 'video' ? t('recordings.video') : t('recordings.audio')))
</script>

<template>
  <section class="take-page__side" :aria-label="t('recordings.reviewTake')">
    <template v-if="!downloaded">
      <h2 class="take-page__side-title">{{ t('recordings.reviewTake') }}</h2>
      <dl class="take-page__stats">
        <div class="take-page__stat"><dt class="take-page__stat-label">{{ t('recordings.duration') }}</dt><dd class="take-page__stat-value take-page__stat-value--lat">{{ formatDuration(take.durationMs) }}</dd></div>
        <div class="take-page__stat"><dt class="take-page__stat-label">{{ t('recordings.format') }}</dt><dd class="take-page__stat-value">{{ container }} · {{ kindLabel }}</dd></div>
      </dl>
      <TakeStorageStatus :take="take" actions detailed />
      <h3 class="take-page__place">{{ take.driveOnly ? t('uploads.driveOnlyTitle') : place === 'drive' ? t('uploads.bothTitle') : t('recordings.savedHere') }}</h3>
      <p class="ui-lede ui-lede--lg take-page__lede">{{ take.driveOnly ? t('uploads.driveOnlyLede') : endedNote || (place === 'drive' ? t('uploads.bothLede') : t('recordings.keepCopy')) }}</p>
      <UiButton block icon="download" :loading="busy" @click="$emit('download')">{{ t('recordings.downloadOriginal') }}</UiButton>
      <!-- The other actions two to a row (one where the column is narrow); a lone one takes the full width. -->
      <div class="take-page__acts">
        <UiButton v-if="canBackUp" block tone="secondary" icon="up" @click="$emit('backUp')">{{ t('uploads.copyLong') }}</UiButton>
        <UiButton v-if="take.scriptId !== 'none'" block tone="secondary" :to="`/app/scripts/${take.scriptId}/record`">{{ t('recordings.recordAnother') }}</UiButton>
        <!-- Feature 005 (US5, A5): captions built in this browser from the provider's word timings. -->
        <UiButton v-if="captions" block tone="secondary" icon="file" data-testid="take-captions" @click="$emit('captions')">{{ t('ai.captions.action') }}</UiButton>
      </div>
    </template>
    <!-- 6:48 / 6:76 after the download starts -->
    <template v-else>
      <p class="ui-kicker">{{ t('nav.recordings') }}</p>
      <h2 class="take-page__side-title" role="status">{{ t('recordings.sentTitle') }}</h2>
      <p class="ui-lede ui-lede--lg take-page__lede">{{ t('recordings.sentLede') }}</p>
      <UiButton block to="/app/recordings">{{ t('recordings.all') }}</UiButton>
      <UiButton block tone="secondary" @click="downloaded = false">{{ t('library.back') }}</UiButton>
    </template>

    <div class="take-page__manage">
      <button type="button" class="take-page__link" data-testid="take-archive" @click="$emit('archive')">{{ take.archivedAt ? t('library.restore') : t('library.archive') }}</button>
      <button v-if="take.archivedAt" type="button" class="take-page__link take-page__link--danger" data-testid="take-delete" @click="$emit('delete')">{{ t('recordings.deleteForever') }}</button>
    </div>
  </section>
</template>
