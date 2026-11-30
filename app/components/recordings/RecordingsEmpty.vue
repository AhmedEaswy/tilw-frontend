<script setup lang="ts">
/** The recordings list with no takes yet (6:77 first visit); a script's tab offers to record that script. */
defineProps<{ scriptId?: string }>()
const { t } = useI18n()
</script>

<template>
  <section class="rec-list__first">
    <div v-if="scriptId" class="rec-list__first-text">
      <h2>{{ t('recordings.scriptEmptyTitle') }}</h2>
      <p>{{ t('recordings.scriptEmptyLede') }}</p>
      <UiButton tone="cue" :to="`/app/scripts/${scriptId}/record`">{{ t('recordings.recordThis') }}</UiButton>
    </div>
    <div v-else class="rec-list__first-text">
      <h2>{{ t('recordings.firstTitle') }}</h2>
      <p>{{ t('recordings.firstLede') }}</p>
      <UiButton tone="cue" to="/app/scripts">{{ t('recordings.pickScript') }}</UiButton>
    </div>
    <div class="rec-list__first-art" aria-hidden="true">
      <UiGlyph name="video" :size="72" />
      <UiGlyph class="rec-list__first-mic" name="mic" :size="40" />
    </div>
  </section>
</template>
