<script setup lang="ts">
/**
 * The mark watching a password (usePasswordPeek): its eyes follow the typing, shut while the password is shown, and one
 * of them sneaks a look now and then. Blinks while it watches. Decorative. With reduced motion the eyes only open and
 * shut. Styles: components/logo-peek.css.
 */
import { PEEK_BLINK, PEEK_SNEAK, peekGaze } from '~/utils/passwordPeek'

const props = withDefaults(defineProps<{
  /** Pixels, or any CSS length. */
  width?: number | string
  surface?: 'light' | 'stage'
}>(), { width: 72, surface: 'light' })

const SNEAK_EVERY_MS = 2900
const BLINK_MS = 170

const peek = usePasswordPeek()
const reduced = usePreferredReducedMotion()
const root = ref<SVGSVGElement>()
const gaze = computed(() => peekGaze(peek.value))
const style = computed(() => ({
  'inlineSize': typeof props.width === 'number' ? `${props.width}px` : props.width,
  '--peek-x': `${gaze.value.x}px`,
  '--peek-y': `${gaze.value.y}px`,
}))

const still = () => reduced.value === 'reduce' || !root.value?.animate

function blink() {
  if (still() || peek.value.shown) return
  root.value!.querySelectorAll('.logo-peek__dot').forEach(dot => dot.animate(PEEK_BLINK, { duration: BLINK_MS, easing: 'ease-in-out' }))
}
function sneak() {
  const eye = root.value?.querySelector('.logo-peek__eye--right')
  if (still() || !peek.value.shown || !eye || eye.getAnimations().length) return
  eye.animate(PEEK_SNEAK, { duration: 1200 })
}

let blinkTimer: ReturnType<typeof setTimeout> | undefined
let sneakTimer: ReturnType<typeof setInterval> | undefined
function nextBlink() {
  blinkTimer = setTimeout(() => {
    if (!document.hidden) blink()
    nextBlink()
  }, 3200 + Math.random() * 3000)
}
// The first look comes a few seconds after the eyes shut, then keeps the same beat.
watch(() => peek.value.shown, (shown) => {
  clearInterval(sneakTimer)
  if (shown) sneakTimer = setInterval(sneak, SNEAK_EVERY_MS)
})
onMounted(nextBlink)
onBeforeUnmount(() => {
  clearTimeout(blinkTimer)
  clearInterval(sneakTimer)
})
</script>

<template>
  <svg
    ref="root"
    class="logo-peek"
    :class="[`logo-peek--${surface}`, { 'logo-peek--shut': peek.shown }]"
    :style="style"
    viewBox="0 0 23.1466 21.3007"
    aria-hidden="true"
  >
    <path :d="MARK_PATHS[2]" />
    <g class="logo-peek__eyes">
      <g class="logo-peek__eye"><path class="logo-peek__dot" :d="MARK_PATHS[0]" /></g>
      <g class="logo-peek__eye logo-peek__eye--right"><path class="logo-peek__dot" :d="MARK_PATHS[1]" /></g>
    </g>
  </svg>
</template>
