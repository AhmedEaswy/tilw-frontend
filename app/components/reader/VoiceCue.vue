<script setup lang="ts">
/**
 * Voice follow guide and switch in the reading transport. While voice follow listens, the text only moves when the
 * speaker talks, so this says what to do: before the first words of a run ("start talking"), while speech is heard
 * ("following your voice", live bars), and after a few quiet seconds ("keep talking to move on"). On but not
 * listening (paused), it says voice follow is on. A click turns voice follow off, or back on when it is off.
 */
const props = defineProps<{
  /** Voice follow is turned on. */
  on: boolean
  /** Recognition is running now. */
  listening?: boolean
  /** When speech was last heard (Date.now()); 0 before any in this listening run. */
  heardAt?: number
}>()
const emit = defineEmits<{ toggle: [] }>()
const { t } = useI18n()

const HEARING_MS = 2500
const now = ref(Date.now())
const timer = useIntervalFn(() => (now.value = Date.now()), 500)
onBeforeUnmount(timer.pause)

const state = computed<'off' | 'ready' | 'start' | 'hearing' | 'quiet'>(() => {
  if (!props.on) return 'off'
  if (!props.listening) return 'ready'
  if (!props.heardAt) return 'start'
  return now.value - props.heardAt < HEARING_MS ? 'hearing' : 'quiet'
})
// A new word shows "hearing" at once, without waiting for the next tick.
watch(() => props.heardAt, () => (now.value = Date.now()))
const action = computed(() => t(props.on ? 'reader.voice.cue.turnOff' : 'reader.voice.cue.off'))

// The pill eases to the new text's width while the old face leaves, so the new face comes in at full size. A hidden
// copy of the new face (`sizer`, patched before the Transition) gives that width; the pill lets go once it is there.
const pill = ref<HTMLButtonElement>()
const sizer = ref<HTMLElement>()
function resize(old: Element) {
  const el = pill.value
  if (!el || !sizer.value) return
  const to = el.offsetWidth - (old as HTMLElement).offsetWidth + sizer.value.offsetWidth
  el.style.inlineSize = `${el.offsetWidth}px`
  void el.offsetWidth
  el.style.inlineSize = `${to}px`
  // Let go even if no transitionend comes (same width, reduced motion, hidden tab).
  setTimeout(() => {
    if (pill.value?.style.inlineSize === `${to}px`) pill.value.style.inlineSize = ''
  }, 400)
}
function release(e: TransitionEvent) {
  if (e.target === pill.value && e.propertyName === 'inline-size') pill.value!.style.inlineSize = ''
}
</script>

<template>
  <button ref="pill" type="button" class="voice-cue" :class="`is-${state}`" :aria-pressed="on" :title="action" @click="emit('toggle')" @transitionend="release">
    <span ref="sizer" class="voice-cue__face voice-cue__sizer" aria-hidden="true">
      <span class="voice-cue__mic" />
      <span class="voice-cue__text">{{ t(`reader.voice.cue.${state}`) }}</span>
    </span>
    <!-- A new state slides in from below while the old one leaves upwards. -->
    <Transition name="voice-cue-swap" mode="out-in" @before-leave="resize">
      <span :key="state" class="voice-cue__face">
        <span class="voice-cue__mic" aria-hidden="true">
          <span v-if="state === 'hearing'" class="voice-cue__bars"><i /><i /><i /><i /></span>
          <UiGlyph v-else name="mic" :size="16" />
        </span>
        <span class="voice-cue__text" aria-live="polite">{{ t(`reader.voice.cue.${state}`) }}</span>
      </span>
    </Transition>
  </button>
</template>
