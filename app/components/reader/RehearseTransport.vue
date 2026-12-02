<script setup lang="ts">
/**
 * Rehearsal transport bar: its skeleton while the script loads (so the monitor does not grow and shrink back), then
 * ReaderControls once there is something to read here, with the voice follow guide while it listens. Styles: pages/rehearse.css (`.rehearse__controls`, `__t-*`).
 */
import type { ReaderEngine } from '~/composables/useReaderEngine'

defineProps<{
  engine: ReaderEngine
  remote: boolean
  /** Voice follow is listening, and when speech was last heard (VoiceCue). */
  listening?: boolean
  heardAt?: number
}>()
defineEmits<{ settings: [] }>()
const reader = useReaderStore()
</script>

<template>
  <div v-if="reader.status === 'idle' || reader.status === 'loading'" class="rehearse__controls rehearse__transport-skel" aria-hidden="true">
    <span class="rehearse__t-main"><UiSkeleton tone="stage" h="44px" w="44px" r="50%" /><UiSkeleton tone="stage" h="48px" w="132px" r="12px" /><UiSkeleton tone="stage" h="44px" w="44px" r="50%" /></span>
    <span class="rehearse__t-extra"><UiSkeleton tone="stage" h="44px" w="44px" r="50%" /><UiSkeleton tone="stage" h="16px" w="90px" r="4px" /></span>
  </div>
  <ReaderControls
    v-else-if="reader.status === 'ready' && reader.paragraphs.length && !remote"
    class="rehearse__controls"
    :playing="engine.playing.value"
    :counting="engine.countdown.value > 0"
    :manual="reader.settings.mode === 'manual'"
    :wpm="reader.settings.wpm"
    :can-prev="engine.phrase.value > 0 || engine.ended.value"
    @toggle="engine.toggle()"
    @prev="engine.prev()"
    @next="engine.next()"
    @rewind="engine.restart()"
    @settings="$emit('settings')"
  >
    <Transition name="voice-cue">
      <VoiceCue v-if="listening" :heard-at="heardAt ?? 0" />
    </Transition>
  </ReaderControls>
</template>
