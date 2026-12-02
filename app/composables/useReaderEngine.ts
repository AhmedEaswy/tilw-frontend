/**
 * Reader engine (US5, T060): plays a script at a constant WPM on requestAnimationFrame, or steps one
 * phrase block (the highlighted line) at a time with Next / Previous and in manual mode. Exposes `progress` (words read) and the current paragraph; the
 * surface maps progress to a stepped scroll offset (one move per line) with `progressToY`. Optional countdown before playing.
 */
import type { Ref } from 'vue'
import type { ReadingSettings } from '~/services/types'

export interface ReaderEngineOptions {
  /** Word count per paragraph. */
  words: Ref<number[]>
  /**
   * Word count per phrase block, in reading order (the stage highlights one at a time). Next and previous step by
   * these; without them they step by paragraph.
   */
  phrases?: Ref<number[]>
  settings: Ref<ReadingSettings>
  /** Pause marks: where to hold still, as a word position and seconds. */
  pauses?: Ref<{ at: number; sec: number }[]>
  /** Voice follow is listening: playback waits for `followTo` instead of the clock and pause marks. */
  following?: Ref<boolean>
  /** Called when playback reaches the end of the script. */
  onEnd?: () => void
  /**
   * The window whose frames drive playback, when not this one (feature 008: the floating window, which keeps getting
   * frames while this tab is hidden behind other apps).
   */
  frames?: Ref<Window | null>
}

export function useReaderEngine(opts: ReaderEngineOptions) {
  const timeline = computed(() => buildTimeline(opts.words.value))
  const progress = ref(0)
  const playing = ref(false)
  /** Seconds left in the pre-roll countdown, or 0. */
  const countdown = ref(0)
  const ended = ref(false)
  /** Word position of the pause being held, or null. */
  const holdAt = ref<number | null>(null)

  const paragraph = computed(() => paragraphOfProgress(timeline.value, progress.value))
  const total = computed(() => timeline.value.words.length)
  /** The steps Next and Previous move by: phrase blocks when known, else paragraphs. */
  const steps = computed(() => (opts.phrases?.value.length ? buildTimeline(opts.phrases.value) : timeline.value))
  const phrase = computed(() => paragraphOfProgress(steps.value, progress.value))
  const phraseTotal = computed(() => steps.value.words.length)

  let raf = 0
  /** The window `raf` was requested from. */
  let rafWin: Window | null = null
  let last = 0
  let holdUntil = 0
  let countdownTimer: ReturnType<typeof setInterval> | undefined

  function request(cb: FrameRequestCallback): number {
    rafWin = opts.frames?.value ?? window
    return rafWin.requestAnimationFrame(cb)
  }
  function cancel() {
    // A closed window may already be gone.
    try {
      rafWin?.cancelAnimationFrame(raf)
    } catch {
      // nothing to cancel
    }
    rafWin = null
  }

  function frame(now: number) {
    if (!playing.value) return
    // Keep real time on slow or throttled devices; a hidden tab restarts the clock instead (see below).
    const dt = last ? Math.min(now - last, 1000) : 0
    last = now
    if (opts.following?.value) {
      holdAt.value = null
      return void (raf = request(frame))
    }
    if (holdAt.value !== null) {
      if (now < holdUntil) return void (raf = request(frame))
      holdAt.value = null
    }
    // Crossing a pause mark: stop on it for its seconds, then carry on.
    const step = stepWithPauses(timeline.value, progress.value, dt, opts.settings.value.wpm, opts.pauses?.value)
    progress.value = step.progress
    if (step.hold) {
      holdAt.value = step.hold.at
      holdUntil = now + step.hold.sec * 1000
    }
    if (progress.value >= timeline.value.total) {
      stop()
      ended.value = true
      opts.onEnd?.()
      return
    }
    raf = request(frame)
  }

  function startLoop() {
    playing.value = true
    last = 0
    raf = request(frame)
  }

  function clearCountdown() {
    if (countdownTimer) clearInterval(countdownTimer)
    countdownTimer = undefined
    countdown.value = 0
  }

  /**
   * Start playing (constant mode). Runs the countdown first when one is set, unless `countdown: false`
   * (the recording studio runs its own countdown before the take).
   */
  function play(o: { countdown?: boolean } = {}) {
    if (opts.settings.value.mode !== 'constant' || playing.value || countdown.value) return
    if (ended.value || progress.value >= timeline.value.total) restart()
    const sec = o.countdown === false ? 0 : opts.settings.value.countdownSec
    if (!sec) return startLoop()
    countdown.value = sec
    countdownTimer = setInterval(() => {
      countdown.value -= 1
      if (countdown.value <= 0) {
        clearCountdown()
        startLoop()
      }
    }, 1000)
  }

  function stop() {
    holdAt.value = null
    playing.value = false
    cancel()
    clearCountdown()
  }

  function toggle() {
    if (playing.value || countdown.value) stop()
    else play()
  }

  function goTo(i: number) {
    holdAt.value = null
    ended.value = false
    progress.value = paragraphStart(timeline.value, i)
  }
  /** Start of step `i` (a phrase block, or a paragraph without phrases). */
  function goToStep(i: number) {
    holdAt.value = null
    ended.value = false
    progress.value = paragraphStart(steps.value, i)
  }
  const next = () => {
    if (phrase.value + 1 >= phraseTotal.value) {
      // Manual mode reaches the end by stepping past the last paragraph.
      stop()
      progress.value = timeline.value.total
      ended.value = true
      opts.onEnd?.()
      return
    }
    goToStep(phrase.value + 1)
  }
  const prev = () => goToStep(ended.value ? phraseTotal.value - 1 : phrase.value - 1)
  /** Back to the start of the paragraph being read (or the previous one when already at its start). */
  function rewind() {
    const start = paragraphStart(timeline.value, paragraph.value)
    goTo(progress.value - start < 1 && !ended.value ? paragraph.value - 1 : paragraph.value)
  }
  function restart() {
    holdAt.value = null
    ended.value = false
    progress.value = 0
  }
  function seek(p: number) {
    holdAt.value = null
    ended.value = false
    progress.value = Math.min(Math.max(0, p), Math.max(0, timeline.value.total - 1))
  }

  /** Voice follow moves the reader; reaching the last word ends the run. */
  function followTo(p: number) {
    holdAt.value = null
    if (p >= timeline.value.total) {
      progress.value = timeline.value.total
      stop()
      ended.value = true
      opts.onEnd?.()
      return
    }
    ended.value = false
    progress.value = Math.max(0, p)
  }

  // Switching to manual stops playback and snaps to the paragraph start.
  watch(() => opts.settings.value.mode, (m) => {
    if (m === 'manual') {
      stop()
      if (!ended.value) goToStep(phrase.value)
    }
  })

  // Frames move to (or back from) the floating window: carry on there; the clocks of the two windows differ.
  if (opts.frames) {
    watch(opts.frames, () => {
      if (!playing.value) return
      cancel()
      last = 0
      raf = request(frame)
    })
  }

  // A hidden tab gets no frames: start timing again from the next visible frame so the text doesn't jump.
  function onVisibility() {
    last = 0
  }
  onMounted(() => document.addEventListener('visibilitychange', onVisibility))
  onBeforeUnmount(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    stop()
  })

  return { timeline, progress, playing, countdown, ended, holdAt, paragraph, total, phrase, phraseTotal, play, stop, toggle, next, prev, rewind, restart, goTo, seek, followTo }
}

export type ReaderEngine = ReturnType<typeof useReaderEngine>
