<script setup lang="ts">
/**
 * Feature 008: the floating window's actions bar (design A). Three zones: start = from the start + time read;
 * centre = previous / play / next; end = the reading settings button (spec 011: speed is no longer set from the window). Manual mode has no clock
 * to play, so play steps to the next line (as Space does).
 */
const props = defineProps<{
  playing: boolean
  counting: boolean
  manual: boolean
  canPrev: boolean
  /** Seconds read and the script's length at this speed. */
  elapsed: number
  total: number
  settingsOpen: boolean
}>()
defineEmits<{ toggle: []; prev: []; next: []; rewind: []; settings: [] }>()
const { t } = useI18n()
const active = computed(() => props.playing || props.counting)

function clock(s: number) {
  const v = Math.max(0, Math.round(s))
  const m = Math.floor(v / 60)
  const r = v % 60
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`
}
const time = computed(() => `${clock(props.elapsed)} / ${clock(props.total)}`)
</script>

<template>
  <div class="floating-transport" role="toolbar" :aria-label="t('reader.transport')">
    <div class="floating-transport__zone floating-transport__zone--start">
      <button type="button" class="floating-transport__btn" :aria-label="t('reader.rewind')" @click="$emit('rewind')">
        <UiGlyph name="rewind" :size="18" />
      </button>
      <span class="floating-transport__time" dir="ltr">{{ time }}</span>
    </div>

    <div class="floating-transport__zone floating-transport__zone--main">
      <button type="button" class="floating-transport__btn" :aria-label="t('reader.prev')" :disabled="!canPrev" @click="$emit('prev')">
        <UiGlyph name="prev" :size="18" />
      </button>
      <button
        type="button"
        class="floating-transport__play"
        :aria-label="manual ? t('reader.next') : active ? t('reader.pause') : t('reader.play')"
        :aria-pressed="manual ? undefined : active"
        @click="manual ? $emit('next') : $emit('toggle')"
      >
        <UiGlyph :name="manual ? 'next' : active ? 'pause' : 'play'" :size="18" />
      </button>
      <button type="button" class="floating-transport__btn" :aria-label="t('reader.next')" @click="$emit('next')">
        <UiGlyph name="next" :size="18" />
      </button>
    </div>

    <div class="floating-transport__zone floating-transport__zone--end">
      <button
        type="button"
        class="floating-transport__btn floating-transport__gear"
        data-float-gear
        :class="{ 'is-on': settingsOpen }"
        :aria-label="t('reader.openSettings')"
        :aria-expanded="settingsOpen"
        @click="$emit('settings')"
      >
        <UiGlyph name="settings" :size="18" />
      </button>
    </div>
  </div>
</template>
