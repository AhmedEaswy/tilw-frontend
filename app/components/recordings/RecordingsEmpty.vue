<script setup lang="ts">
/**
 * The recordings list with no takes yet (6:77 first visit); a script's tab offers to record that script, or to
 * rehearse it first. The picture is a camera screen with the logo waiting on it (its dots pulse like REC).
 */
defineProps<{ scriptId?: string }>()
const { t } = useI18n()
</script>

<template>
  <section class="rec-list__first">
    <div v-if="scriptId" class="rec-list__first-text">
      <h2>{{ t('recordings.scriptEmptyTitle') }}</h2>
      <p>{{ t('recordings.scriptEmptyLede') }}</p>
      <div class="rec-list__first-acts">
        <UiButton tone="cue" :to="`/app/scripts/${scriptId}/record`">{{ t('recordings.recordThis') }}</UiButton>
        <NuxtLink class="rec-list__first-alt" :to="`/app/scripts/${scriptId}/rehearse`">{{ t('empty.recordings.rehearseFirst') }}</NuxtLink>
      </div>
    </div>
    <div v-else class="rec-list__first-text">
      <h2>{{ t('recordings.firstTitle') }}</h2>
      <p>{{ t('recordings.firstLede') }}</p>
      <UiButton tone="cue" to="/app/scripts">{{ t('recordings.pickScript') }}</UiButton>
    </div>
    <div class="rec-list__first-art" aria-hidden="true">
      <div class="rec-list__first-screen">
        <span class="rec-list__first-rec">REC</span>
        <LogoMotion motion="load" surface="stage" :width="64" />
      </div>
      <span class="rec-list__first-mic"><UiGlyph name="mic" :size="26" /></span>
    </div>
  </section>
</template>
