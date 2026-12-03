<script setup lang="ts">
/**
 * The logo drawn inline so its parts can move (utils/logoMotion.ts). Between animations it is the still logo, and with
 * reduced motion it always is. Decorative unless it has a `label`. A new `motion`, or a new truthy `playKey`, plays it again.
 * Styles: components/logo-motion.css. For a logo that never moves, use BrandSignature.
 */
import type { DropFrom, LogoMotionName } from '~/utils/logoMotion'

const props = withDefaults(defineProps<{
  motion: LogoMotionName
  layout?: 'mark' | 'signature'
  /** `current`: all of it in the text colour around it (buttons). */
  surface?: 'light' | 'stage' | 'current'
  /** Pixels, or any CSS length. */
  width?: number | string
  /** Where the dots come from in `drop`. */
  from?: DropFrom
  /** Play when it appears. Off: only on `playKey`, `every` or hover. */
  autoplay?: boolean
  /** Seconds of rest between plays; 0 plays once. */
  every?: number
  /** Repeats un-write the logo before writing it again, instead of fading it away. */
  erase?: boolean
  /** Another animation for pointing at the logo. */
  hover?: LogoMotionName
  playKey?: unknown
  /** Microphone level, 0..1, for `voice`. */
  level?: number
  label?: string
}>(), { layout: 'mark', surface: 'light', width: 67, from: 'top', autoplay: true, every: 0, hover: undefined, playKey: undefined, level: 0, label: undefined })

const FADE_MS = 280
/** Erasing: faster than writing, with a breath on the empty space before the pen starts again. */
const ERASE_RATE = 1.6
const ERASE_HOLD_MS = 200
const id = useId()
const root = ref<SVGSVGElement>()
const signature = computed(() => props.layout === 'signature')
/** The part of the drawing the running animation needs: the pen's mask, or the window the name comes out of. */
const drawing = ref<LogoMotionName | null>(null)
const penned = computed(() => drawing.value === 'pen' || drawing.value === 'load')

const reduced = usePreferredReducedMotion()
let running: Animation[] = []
let timer: ReturnType<typeof setTimeout> | undefined
let run = 0

function stop() {
  run++
  clearTimeout(timer)
  running.forEach(a => a.cancel())
  running = []
  drawing.value = null
}

const parts = (name: string) => Array.from(root.value?.querySelectorAll<SVGElement>(`[data-part="${name}"]`) ?? [])

function animate(name: LogoMotionName) {
  return logoTracks(name, props.from).flatMap(track => parts(track.part).map((el, i) =>
    el.animate(track.keyframes, { ...track.timing, delay: Number(track.timing.delay ?? 0) + i * (track.stagger ?? 0) })))
}
/** The same animation run backwards from the finished logo: the last letter goes first. It stays erased until cancelled. */
function unwrite(name: LogoMotionName) {
  const all = animate(name)
  // Every part has to end at the same moment, or running backwards would start them all at once.
  const total = Math.max(...all.map(a => Number(a.effect!.getComputedTiming().endTime)))
  for (const a of all) {
    const end = Number(a.effect!.getComputedTiming().endTime)
    a.effect!.updateTiming({ endDelay: total - end, fill: 'both' })
    a.playbackRate = -ERASE_RATE
    a.currentTime = total
  }
  return all
}

async function play(name: LogoMotionName = props.motion, repeat = false) {
  stop()
  if (!root.value?.animate || reduced.value === 'reduce') return
  const mine = run
  try {
    // A repeat rewrites a logo that is on screen: it is erased or fades away first instead of vanishing.
    if (repeat && props.erase) {
      drawing.value = name
      await nextTick()
      if (mine !== run) return
      running = unwrite(name)
      await Promise.all(running.map(a => a.finished))
      await new Promise(resolve => setTimeout(resolve, ERASE_HOLD_MS))
      if (mine !== run) return
    } else if (repeat) {
      running = parts('all').map(el => el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: FADE_MS, fill: 'forwards' }))
      await Promise.all(running.map(a => a.finished))
      if (mine !== run) return
    }
    drawing.value = name
    await nextTick()
    if (mine !== run) return
    const gone = running
    running = animate(name)
    gone.forEach(a => a.cancel())
    await Promise.all(running.map(a => a.finished))
  } catch {
    return // cancelled: a newer play or the unmount took over
  }
  if (mine !== run) return
  stop()
  rest()
}

function rest() {
  clearTimeout(timer)
  if (props.every > 0) timer = setTimeout(() => (document.hidden ? rest() : void play(props.motion, true)), props.every * 1000)
}

function onHover() {
  if (props.hover && !running.length) void play(props.hover)
}

const begin = () => (props.autoplay ? void play() : rest())
onMounted(begin)
watch(() => props.motion, () => void play(), { flush: 'post' })
watch(() => props.playKey, key => key && void play(), { flush: 'post' })
watch(reduced, r => (r === 'reduce' ? stop() : begin()))
onBeforeUnmount(stop)

// Voice: the right dot follows the microphone now, the left one a moment later, so they don't move as one.
const lifts = ref([0, 0])
watch(() => props.level, (now, before) => {
  if (props.motion === 'voice') lifts.value = reduced.value === 'reduce' ? [0, 0] : [dotLift(before ?? 0), dotLift(now)]
})
const lift = (i: number) => (lifts.value[i] ? { transform: `translateY(${-lifts.value[i]!}px)` } : undefined)
</script>

<template>
  <svg
    ref="root"
    class="logo-motion"
    :class="[`logo-motion--${surface}`, { 'logo-motion--voice': motion === 'voice' }]"
    :style="{ inlineSize: typeof width === 'number' ? `${width}px` : width }"
    :viewBox="signature ? '0 0 143 23.315' : '0 0 23.1466 21.3007'"
    :role="label ? 'img' : undefined"
    :aria-label="label"
    :aria-hidden="label ? undefined : 'true'"
    @pointerenter="onHover"
  >
    <defs>
      <mask :id="`${id}-pen`" maskUnits="userSpaceOnUse" x="-4" y="-4" width="32" height="32">
        <path data-part="pen" class="logo-motion__pen" :class="{ 'logo-motion__pen--short': drawing === 'load' }" :d="PEN_PATH" pathLength="1" />
      </mask>
      <clipPath v-if="signature" :id="`${id}-word`"><rect data-part="word-window" x="25.5" y="-2" width="119" height="28" /></clipPath>
    </defs>
    <g data-part="all">
      <g :transform="signature ? 'translate(0.24 1)' : undefined">
        <g data-part="mark" class="logo-motion__mark">
          <path v-if="drawing === 'load'" :d="MARK_PATHS[2]" opacity="0.22" />
          <g data-part="bowl"><path :d="MARK_PATHS[2]" :mask="penned ? `url(#${id}-pen)` : undefined" /></g>
          <path data-part="dot1" class="logo-motion__dot" :d="MARK_PATHS[0]" :style="lift(0)" />
          <path data-part="dot2" class="logo-motion__dot" :d="MARK_PATHS[1]" :style="lift(1)" />
        </g>
      </g>
      <g v-if="signature" :clip-path="drawing === 'open' ? `url(#${id}-word)` : undefined">
        <g data-part="word" class="logo-motion__word" :class="{ 'logo-motion__word--outlined': drawing === 'pen' }">
          <g transform="translate(29.26 3.43)"><path v-for="d in TILW_PATHS" :key="d" data-part="letter" :d="d" pathLength="1" /></g>
          <g transform="translate(64.55 4.97)"><path v-for="d in PROMPTER_PATHS" :key="d" data-part="letter" :d="d" pathLength="1" /></g>
        </g>
      </g>
    </g>
  </svg>
</template>
