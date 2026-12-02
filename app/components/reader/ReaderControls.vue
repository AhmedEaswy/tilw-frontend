<script setup lang="ts">
/**
 * "Reader transport" (6:26 paused, 6:27 playing, 6:31 phone): previous / play-pause / next, and on wider
 * screens rewind plus the "حجم النص" and "120 كلمة/د" shortcuts into reading settings.
 * Manual mode has nothing to play, so the play action is disabled and the pace chip is hidden.
 * The default slot sits between the two groups (the voice follow guide while it listens).
 */
const props = defineProps<{
  playing: boolean
  counting: boolean
  manual: boolean
  wpm: number
  canPrev: boolean
}>()
defineEmits<{ toggle: []; prev: []; next: []; rewind: []; settings: [] }>()
const { t } = useI18n()
// The reader frames use Western digits in both languages ("الفقرة 2 من 3", "120 كلمة/د").
const nf = computed(() => new Intl.NumberFormat('en'))
const active = computed(() => props.playing || props.counting)
</script>

<template>
  <div class="reader-controls" role="toolbar" :aria-label="t('reader.transport')">
    <div class="reader-controls__main">
      <button type="button" class="reader-controls__round" :aria-label="t('reader.prev')" :disabled="!canPrev" @click="$emit('prev')">
        <UiGlyph name="prev" :size="20" />
      </button>
      <UiButton
        tone="cue"
        class="reader-controls__play"
        :icon-end="active ? 'pause' : 'play'"
        :disabled="manual"
        :aria-pressed="active"
        @click="$emit('toggle')"
      >{{ active ? t('reader.pause') : t('reader.play') }}</UiButton>
      <button type="button" class="reader-controls__round" :aria-label="t('reader.next')" @click="$emit('next')">
        <UiGlyph name="next" :size="20" />
      </button>
    </div>
    <slot />
    <div class="reader-controls__extra">
      <button type="button" class="reader-controls__round" :aria-label="t('reader.rewind')" @click="$emit('rewind')">
        <UiGlyph name="rewind" :size="20" />
      </button>
      <button type="button" class="reader-controls__chip" @click="$emit('settings')">{{ t('reader.fontChip') }}</button>
      <button v-if="!manual" type="button" class="reader-controls__chip" @click="$emit('settings')">{{ t('reader.wpmChip', { n: nf.format(wpm) }) }}</button>
    </div>
  </div>
</template>
