<script setup lang="ts">
/**
 * Voice follow guide in the reading transport: while voice follow listens, the text only moves when the speaker
 * talks, so this says what to do. Three states: before the first words of a run ("start talking"), while speech is
 * heard ("following your voice", live bars), and after a few quiet seconds ("keep talking to move on").
 */
const props = defineProps<{
  /** When speech was last heard (Date.now()); 0 before any in this listening run. */
  heardAt: number
}>()
const { t } = useI18n()

const HEARING_MS = 2500
const now = ref(Date.now())
const timer = useIntervalFn(() => (now.value = Date.now()), 500)
onBeforeUnmount(timer.pause)

const state = computed<'start' | 'hearing' | 'quiet'>(() => {
  if (!props.heardAt) return 'start'
  return now.value - props.heardAt < HEARING_MS ? 'hearing' : 'quiet'
})
// A new word shows "hearing" at once, without waiting for the next tick.
watch(() => props.heardAt, () => (now.value = Date.now()))
</script>

<template>
  <div class="voice-cue" :class="`is-${state}`" role="status">
    <span class="voice-cue__mic" aria-hidden="true">
      <span v-if="state === 'hearing'" class="voice-cue__bars"><i /><i /><i /><i /></span>
      <UiGlyph v-else name="mic" :size="16" />
    </span>
    <span class="voice-cue__text">{{ t(`reader.voice.cue.${state}`) }}</span>
  </div>
</template>
