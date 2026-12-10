<script setup lang="ts">
/**
 * Rehearsal stage (6:26 / 6:27, phone 6:31 / 6:32): the loading skeleton, a load error, the studio-as-remote card
 * (feature 004 L7), or the prompter with its empty and end-of-script overlays (G12). Reads the script from the reader
 * store; the page passes the engine it drives. Styles: pages/rehearse.css (`.rehearse__*`).
 */
import type { ReaderEngine } from '~/composables/useReaderEngine'

defineProps<{
  engine: ReaderEngine
  saidWord: number | null
  smooth: boolean
  remote: boolean
  editorPath: string
  recordPath: string
  /** Feature 008: the prompter is in the floating window; the stage says so instead of scrolling a second copy. */
  floating?: boolean
}>()
defineEmits<{ retry: []; bringBack: [] }>()
const { t } = useI18n()
const reader = useReaderStore()
const errorText = useErrorText()
</script>

<template>
  <div class="rehearse__stage-body">
    <SkeletonRegion v-if="reader.status === 'idle' || reader.status === 'loading'" class="rehearse__surface rehearse__wait" data-testid="reader-skeleton">
      <ReaderSkeleton />
    </SkeletonRegion>
    <div v-else-if="reader.status === 'missing' || reader.status === 'error'" class="rehearse__state">
      <p class="rehearse__state-text">{{ reader.status === 'missing' ? t('editor.missingTitle') : errorText(reader.loadError) }}</p>
      <UiButton v-if="reader.status === 'error'" tone="cue" @click="$emit('retry')">{{ t('common.retry') }}</UiButton>
      <UiButton v-else tone="cue" to="/app/scripts">{{ t('library.backToScripts') }}</UiButton>
    </div>
    <StudioRemote v-else-if="remote" class="rehearse__surface rehearse__studio-remote" />
    <div v-else-if="floating" class="rehearse__state rehearse__floating" role="status">
      <p class="rehearse__state-text">{{ t('reader.float.reading') }}</p>
      <UiButton tone="cue" @click="$emit('bringBack')">{{ t('reader.float.bringBack') }}</UiButton>
    </div>
    <ReaderSurface
      v-else
      class="rehearse__surface"
      :paragraphs="reader.paragraphs"
      :units="reader.units"
      :hold-at="engine.holdAt.value"
      :said-word="saidWord"
      :timeline="engine.timeline.value"
      :progress="engine.progress.value"
      :paragraph="engine.paragraph.value"
      :direction="reader.direction"
      :settings="reader.settings"
      :smooth="smooth"
    >
      <div v-if="!reader.paragraphs.length" class="rehearse__overlay">
        <LogoMotion motion="glass" surface="stage" :width="64" :every="5" />
        <p class="rehearse__overlay-text">{{ t('reader.empty') }}</p>
        <UiButton tone="cue" :to="editorPath">{{ t('reader.openEditor') }}</UiButton>
      </div>
      <div v-else-if="engine.ended.value" class="rehearse__overlay rehearse__end" role="status">
        <h2 class="rehearse__end-title">{{ t('reader.end.title') }}</h2>
        <p class="rehearse__overlay-text">{{ t('reader.end.lede') }}</p>
        <div class="rehearse__end-acts">
          <UiButton tone="cue" icon="rewind" @click="engine.restart()">{{ t('reader.end.restart') }}</UiButton>
          <UiButton tone="dark" :to="recordPath">{{ t('library.setupRecording') }}</UiButton>
        </div>
      </div>
    </ReaderSurface>
  </div>
</template>
