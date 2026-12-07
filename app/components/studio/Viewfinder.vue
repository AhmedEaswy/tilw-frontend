<script setup lang="ts">
/**
 * Studio rec-viewfinder (6:38 camera off, 6:39 preview, 6:50 microphone off, 6:51 sound check): dark glass with
 * a status badge, the live camera or a live waveform, and the "مستوى الصوت" strip with the level meter.
 * The camera preview is mirrored like a mirror; the recorded file is not.
 */
const props = defineProps<{
  kind: 'audio' | 'video'
  stream: MediaStream | null
  level: number
  history: number[]
  compact?: boolean
  /** Spec 011: the merged screen picture is shown as recorded, not mirrored. */
  mirror?: boolean
}>()
const { t } = useI18n()
const video = ref<HTMLVideoElement>()
const live = computed(() => !!props.stream)

watch([video, () => props.stream], ([el, s]) => {
  if (el && el.srcObject !== s) {
    el.srcObject = s
    if (s) void el.play().catch(() => {})
  }
}, { immediate: true })

/** Waveform bars: the recent level history mirrored around the middle. */
const bars = computed(() => {
  const h = props.history.slice(-40)
  return h.map(v => Math.max(0.08, Math.min(1, v * 1.3)))
})
</script>

<template>
  <figure class="rec-viewfinder" :class="[`rec-viewfinder--${kind}`, { 'is-live': live, 'rec-viewfinder--compact': compact }]">
    <div class="rec-viewfinder__glass ui-glass ui-glass--clip">
      <video v-if="kind === 'video' && live" ref="video" class="rec-viewfinder__cam" :class="{ 'is-unmirrored': mirror === false }" autoplay muted playsinline />
      <template v-else-if="kind === 'video'">
        <span class="rec-viewfinder__cam-off" aria-hidden="true"><i class="rec-viewfinder__cam-body"><b class="rec-viewfinder__cam-hole" /></i><i class="rec-viewfinder__cam-lens" /></span>
        <span v-if="compact" class="rec-viewfinder__off-label">{{ t('studio.cameraOff') }}</span>
      </template>
      <div v-else class="rec-viewfinder__audio">
        <span class="rec-viewfinder__mic"><UiGlyph name="mic" :size="28" /></span>
        <div v-if="live" class="rec-viewfinder__wave" aria-hidden="true">
          <i v-for="(b, i) in bars" :key="i" class="rec-viewfinder__wave-bar" :style="{ blockSize: `${Math.round(b * 34)}px` }" />
        </div>
        <span class="rec-viewfinder__cap">{{ live ? t('studio.liveSound') : t('studio.micOff') }}</span>
      </div>

      <span v-if="kind === 'video' && !compact" class="rec-viewfinder__badge">
        <template v-if="live"><i class="rec-viewfinder__dot" />{{ t('studio.livePreview') }}</template>
        <template v-else><UiGlyph name="video" :size="17" />{{ t('studio.cameraOff') }}</template>
      </span>
    </div>
    <figcaption class="rec-viewfinder__strip">
      <span class="rec-viewfinder__label ui-label"><UiGlyph name="mic" :size="18" />{{ t('studio.level') }}</span>
      <LevelMeter :level="level" :active="live" />
    </figcaption>
  </figure>
</template>
