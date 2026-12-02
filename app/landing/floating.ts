import type { LandingCopy } from '~/content/landing'
import { byId, easeInOut, prefersReducedMotion, wait } from './dom'

/**
 * Feature 008, the floating window card (design sample B): the window, in its cue strip style, reads under the camera
 * over a video call, then a
 * screen recording sweeps across the screen; everything it passes is recorded except the window, whose place stays
 * empty. The card is hidden (not removed) while the admin switch is off, so this runs once and simply idles.
 */
export default function initFloating(copy: LandingCopy) {
  if (!byId('fw-vis')) return
  const floatCopy = copy.features.floating
  const visual = byId('fw-vis')
  const chip = byId('fw-chip')
  const chipText = byId('fw-tx')
  const capture = byId('fw-cap')
  const scan = byId('fw-scan')
  const pair = byId('fw-pair')
  const now = byId('fw-now')
  const next = byId('fw-next')
  const progress = byId('fw-prog')
  const scriptLines = copy.film.lines

  const setSweep = (p: number) => {
    capture.style.clipPath = `inset(0 0 0 ${p}%)`
    scan.style.left = `${p}%`
  }

  function setChip(text: string, hidden: boolean) {
    chipText.style.opacity = '0'
    setTimeout(() => {
      chipText.textContent = text
      chip.classList.toggle('ok', hidden)
      chipText.style.opacity = '1'
    }, 160)
  }

  function showEvent(text: string) {
    const label = byId('fw-ev')
    label.textContent = text
    label.classList.remove('go')
    void label.offsetWidth
    label.classList.add('go')
  }

  if (prefersReducedMotion()) {
    // One still frame that tells the story: half the screen recorded, the window missing from that half.
    setSweep(50)
    scan.style.opacity = '1'
    chipText.textContent = floatCopy.hidden
    chip.classList.add('ok')
    return
  }

  let onScreen = true
  new IntersectionObserver((entries) => {
    onScreen = entries[0]!.isIntersecting
  }).observe(visual)
  // Hidden by the admin switch (display: none) counts as off screen too.
  const idle = () => !onScreen || document.hidden || visual.offsetParent === null
  async function step(ms: number) {
    await wait(ms)
    while (idle()) await wait(400)
  }

  // The strip shows the line to say and the next one; every 1.6 s the pair slides up to the next line, and the
  // progress line along the bottom grows with it.
  let line = 0
  const setProgress = () => (progress.style.width = `${((line + 1) / scriptLines.length) * 100}%`)
  setProgress()
  setInterval(() => {
    if (idle()) return
    pair.classList.add('out')
    setTimeout(() => {
      line = (line + 1) % scriptLines.length
      now.textContent = scriptLines[line]!
      next.textContent = scriptLines[(line + 1) % scriptLines.length]!
      progress.style.transition = line === 0 ? 'none' : ''
      setProgress()
      pair.classList.remove('out')
      pair.classList.add('in')
      void pair.offsetWidth
      pair.classList.remove('in')
    }, 180)
  }, 1600)

  /** Moves the recording line from the right edge to the left; holds while the card is off screen. */
  function sweep(ms: number) {
    return new Promise<void>((resolve) => {
      let elapsed = 0
      let last = performance.now()
      const frame = (t: number) => {
        if (!idle()) elapsed += t - last
        last = t
        const k = Math.min(1, elapsed / ms)
        setSweep(100 - 100 * easeInOut(k))
        if (k < 1) requestAnimationFrame(frame)
        else resolve()
      }
      requestAnimationFrame(frame)
    })
  }

  void (async function loop() {
    for (;;) {
      capture.style.transition = 'none'
      capture.style.opacity = '1'
      setSweep(100)
      void capture.offsetWidth
      capture.style.transition = ''
      setChip(floatCopy.chip, false)
      await step(1400)
      showEvent(floatCopy.recStart)
      scan.style.opacity = '1'
      await sweep(2600)
      scan.style.opacity = '0'
      setChip(floatCopy.hidden, true)
      showEvent(floatCopy.notRecorded)
      await step(3200)
      capture.style.opacity = '0'
      await step(600)
    }
  })()
}
