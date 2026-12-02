// Ported from the tilwprompter v4 artifact (plans script).
import type { LandingCopy } from '~/content/landing'
import { byId, prefersReducedMotion, wait } from './dom'

/** The plans section's AI demo: a sentence is "scanned", split into two lines, then joined again, on a loop. */
export default function initPlans(copy: LandingCopy) {
  const aiCopy = copy.plans.ai

  const demo = byId('pl-ai')
  if (!demo) return
  const reducedMotion = prefersReducedMotion()

  if (!reducedMotion) {
    byId('pl-dots').innerHTML = Array.from(
      { length: 18 },
      (_, i) => `<i style="left:${(i * 53) % 100}%;--s:${3 + (i * 7) % 5}px;--t:${6 + (i * 13) % 7}s;--d:${-(i * 1.3) % 8}s"></i>`,
    ).join('')
  }

  const words = aiCopy.words
  const wordBox = demo.querySelector<HTMLElement>('.pl-words')!
  wordBox.innerHTML = words.map((word, i) => `<span class="${i > 4 ? 'l2' : ''}">${word}</span>`).join('')
  const wordSpans = [...wordBox.querySelectorAll<HTMLElement>('span')]
  const lineBreak = document.createElement('i')
  lineBreak.className = 'br'
  const applyButton = demo.querySelector<HTMLElement>('.pl-apply')!
  const scanLine = demo.querySelector<HTMLElement>('.pl-scan')!

  /** FLIP: measure, change the layout, then animate each word from where it was to where it is now. */
  function flip(mutate: () => void) {
    const before = wordSpans.map((span) => span.getBoundingClientRect())
    mutate()
    const after = wordSpans.map((span) => span.getBoundingClientRect())
    wordSpans.forEach((span, i) => {
      span.style.transition = 'none'
      span.style.transform = `translate(${before[i]!.left - after[i]!.left}px,${before[i]!.top - after[i]!.top}px)`
    })
    void wordBox.offsetWidth
    wordSpans.forEach((span, i) => {
      span.style.transition = `transform .55s cubic-bezier(.3,.8,.2,1) ${i * 35}ms`
      span.style.transform = 'none'
    })
  }
  const split = () => flip(() => {
    wordBox.insertBefore(lineBreak, wordSpans[5]!)
    wordBox.classList.add('split')
  })
  const join = () => flip(() => {
    lineBreak.remove()
    wordBox.classList.remove('split')
  })

  if (reducedMotion) {
    split()
    return
  }

  let onScreen = true
  new IntersectionObserver((entries) => {
    onScreen = entries[0]!.isIntersecting
  }).observe(demo)

  void (async function loop() {
    for (;;) {
      if (!onScreen || document.hidden) {
        await wait(500)
        continue
      }
      applyButton.classList.remove('done')
      applyButton.textContent = aiCopy.apply
      await wait(900)
      scanLine.classList.remove('go')
      void scanLine.offsetWidth
      scanLine.classList.add('go')
      await wait(700)
      split()
      await wait(1200)
      applyButton.classList.add('down')
      await wait(140)
      applyButton.classList.remove('down')
      applyButton.classList.add('done')
      applyButton.textContent = aiCopy.applied
      await wait(2600)
      join()
      await wait(900)
    }
  })()
}
