// Ported from the tilwprompter v4 artifact (remote script).
import type { LandingCopy } from '~/content/landing'
import { byId, prefersReducedMotion } from './dom'

type RemoteAction = 'play' | 'next' | 'prev' | 'inc' | 'dec'

/**
 * The "phone remote" feature card: a phone's buttons drive a small prompter. It plays itself on a loop until the
 * visitor presses a button; then it only follows their presses.
 */
export default function initRemote(copy: LandingCopy) {
  const film = copy.film
  const remoteCopy = copy.features.remote

  if (!byId('rk-ls')) return
  const reducedMotion = prefersReducedMotion()
  const scriptLines = film.lines
  const lineList = byId('rk-ls')
  lineList.innerHTML = scriptLines.map((text) => `<p>${text}</p>`).join('')
  const lineEls = [...lineList.children]

  let current = 0
  let playing = false
  let wpm = 120
  let readTimer: ReturnType<typeof setInterval> | undefined
  let autoplay = !reducedMotion
  let loopStep = 0
  let onScreen = true

  function showLine(n: number) {
    current = (n + scriptLines.length) % scriptLines.length
    lineList.style.transform = `translateY(${44 - current * 44}px)`
    lineEls.forEach((p, j) => p.classList.toggle('on', j === current))
  }

  function scheduleReading() {
    clearInterval(readTimer)
    if (playing) {
      readTimer = setInterval(() => {
        if (onScreen) showLine(current + 1)
      }, Math.round(1400 * 120 / wpm))
    }
  }

  /** Presses a phone button: the signal dot travels, the event label shows, then the prompter applies it. */
  function send(button: HTMLElement, label: string, apply: () => void) {
    button.classList.add('down')
    setTimeout(() => button.classList.remove('down'), 140)
    if (button.classList.contains('rk-tl')) {
      button.classList.remove('ring')
      void button.offsetWidth
      button.classList.add('ring')
    }
    const signalDot = byId('rk-dot')
    signalDot.classList.remove('go')
    void signalDot.offsetWidth
    signalDot.classList.add('go')
    const eventLabel = byId('rk-evt')
    eventLabel.textContent = label
    eventLabel.classList.remove('go')
    void eventLabel.offsetWidth
    eventLabel.classList.add('go')
    setTimeout(() => {
      apply()
      const cue = byId('rk-cue')
      cue.classList.add('flash')
      setTimeout(() => cue.classList.remove('flash'), 260)
    }, 420)
  }

  function setPlay(on: boolean) {
    playing = on
    byId('rk-pi').innerHTML = on ? '<path d="M7 5h4v14H7zM13 5h4v14h-4z"/>' : '<path d="M8 5v14l11-7z"/>'
    byId('rk-pt').textContent = on ? film.stop : film.play
    byId('rk-state').classList.toggle('run', on)
    byId('rk-stx').textContent = on ? remoteCopy.reading : remoteCopy.stopped
    byId('rk-pz').classList.toggle('on', !on)
    scheduleReading()
  }

  function setWpm(value: number) {
    wpm = Math.max(80, Math.min(200, value))
    byId('rk-sv').textContent = String(wpm)
    byId('rk-w').textContent = wpm + ' WPM'
    byId('rk-w').classList.add('hot')
    setTimeout(() => byId('rk-w').classList.remove('hot'), 500)
    scheduleReading()
  }

  const actions: Record<RemoteAction, () => void> = {
    play: () => send(byId('rk-play'), playing ? film.stop : film.play, () => setPlay(!playing)),
    next: () => send(byId('rk-next'), remoteCopy.next, () => showLine(current + 1)),
    prev: () => send(byId('rk-prev'), remoteCopy.prev, () => showLine(current - 1)),
    inc: () => send(byId('rk-inc'), remoteCopy.faster, () => setWpm(wpm + 20)),
    dec: () => send(byId('rk-dec'), remoteCopy.slower, () => setWpm(wpm - 20)),
  }
  for (const id of Object.keys(actions) as RemoteAction[]) {
    byId('rk-' + id).onclick = () => {
      autoplay = false
      actions[id]()
    }
  }

  showLine(0)
  setPlay(false)
  byId('rk-pz').classList.remove('on')
  new IntersectionObserver((entries) => {
    onScreen = entries[0]!.isIntersecting
  }).observe(lineList.closest('.rk-vis')!)

  const demoLoop: RemoteAction[] = ['play', 'inc', 'next', 'inc', 'prev', 'dec', 'dec', 'play']
  setInterval(() => {
    if (!autoplay || !onScreen || document.hidden) return
    actions[demoLoop[loopStep % demoLoop.length]!]()
    loopStep++
  }, 1600)
}
