<script setup lang="ts">
/**
 * A short explanation next to a control, e.g. why Dictate is disabled in a browser without speech recognition
 * (spec 005 gaps G-A5). Shows on hover, on keyboard focus and on
 * tap (phones have no hover); Esc, leaving, blur or a tap elsewhere hides it. The trigger gets the tooltip's id through
 * the slot (`describedby`) for `aria-describedby`, so screen readers read it with the control.
 *
 * Put it around a focusable trigger. For a "disabled" control that should still explain itself, use
 * `aria-disabled="true"` instead of `disabled`: a disabled button can't take focus or taps.
 */
import { onBeforeUnmount, ref, useId, watch } from 'vue'
import { useAnchoredPopover } from '~/composables/useAnchoredPopover'

defineProps<{ text: string }>()
const id = useId()
const root = ref<HTMLElement | null>(null)
const pop = ref<HTMLElement | null>(null)
const { open, show, hide } = useAnchoredPopover(root, root, pop, { matchWidth: false, gap: 6 })

// Esc hides it wherever focus is (shown by hover, focus may be elsewhere).
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) {
    e.stopPropagation()
    hide()
  }
}
watch(open, (on) => {
  if (typeof document === 'undefined') return
  if (on) document.addEventListener('keydown', onKey, true)
  else document.removeEventListener('keydown', onKey, true)
})
onBeforeUnmount(() => typeof document !== 'undefined' && document.removeEventListener('keydown', onKey, true))
</script>

<template>
  <span
    ref="root"
    class="ui-tooltip"
    @pointerenter="e => e.pointerType === 'mouse' && show()"
    @pointerleave="e => e.pointerType === 'mouse' && hide()"
    @focusin="show"
    @focusout="hide"
    @click="show"
  >
    <slot :describedby="id" />
    <span :id="id" ref="pop" role="tooltip" popover="manual" class="ui-tooltip__tip" :class="{ 'is-open': open }" data-testid="tooltip">{{ text }}</span>
  </span>
</template>
