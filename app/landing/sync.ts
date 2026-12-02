// Ported from the tilwprompter v4 artifact (sync script).
import type { LandingCopy } from '~/content/landing'
import { byId, easeInOut, prefersReducedMotion, wait } from './dom'

/**
 * The "one account, two devices" feature card: a change on the laptop or the phone travels along a beam and shows up
 * on the other device.
 */
export default function initSync(copy: LandingCopy) {
  const syncCopy = copy.features.sync

  if (!byId('sk-vis')) return
  const reducedMotion = prefersReducedMotion()
  const visual = byId('sk-vis')
  const beam = byId<SVGPathElement>('sk-beam')

  /* draw the beam between the laptop's left edge and the phone's right edge, whatever the card width */
  function layout() {
    const box = visual.getBoundingClientRect()
    const laptop = byId('sk-lap').getBoundingClientRect()
    const phone = byId('sk-phn').getBoundingClientRect()
    const x1 = laptop.left - box.left + 2
    const y1 = laptop.top - box.top + laptop.height * 0.45
    const x2 = phone.right - box.left - 2
    const y2 = phone.top - box.top + phone.height * 0.45
    const midX = (x1 + x2) / 2
    const lift = Math.min(26, (x1 - x2) * 0.25)
    beam.setAttribute('d', `M${x1} ${y1} C ${midX + (x1 - x2) * 0.15} ${y1 - lift}, ${midX - (x1 - x2) * 0.15} ${y2 - lift}, ${x2} ${y2}`)
  }
  new ResizeObserver(layout).observe(visual)
  layout()

  /** Sends a signal dot along the beam (laptop → phone, or back when `reverse`); resolves when it arrives. */
  function send(reverse: boolean, ms = 700) {
    return new Promise<void>((resolve) => {
      const length = beam.getTotalLength()
      const svg = beam.ownerSVGElement!
      const signal = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
      signal.setAttribute('r', '4')
      signal.setAttribute('class', 'sk-sig')
      svg.appendChild(signal)
      beam.classList.add('live')
      const t0 = performance.now()
      const frame = (t: number) => {
        const k = Math.min(1, (t - t0) / ms)
        const eased = easeInOut(k)
        const point = beam.getPointAtLength(length * (reverse ? 1 - eased : eased))
        signal.setAttribute('cx', String(point.x))
        signal.setAttribute('cy', String(point.y))
        if (k < 1) {
          requestAnimationFrame(frame)
        }
        else {
          signal.remove()
          beam.classList.remove('live')
          resolve()
        }
      }
      frame(t0)
    })
  }

  function showEvent(text: string) {
    const eventLabel = byId('sk-ev')
    eventLabel.textContent = text
    eventLabel.classList.remove('go')
    void eventLabel.offsetWidth
    eventLabel.classList.add('go')
  }

  function flash(el: HTMLElement) {
    el.classList.remove('sk-flash')
    void el.offsetWidth
    el.classList.add('sk-flash')
  }

  async function cross(fromLaptop: boolean, label: string, apply: () => void) {
    showEvent(label)
    await send(!fromLaptop)
    apply()
  }

  const firstChild = (id: string) => byId(id).firstChild as HTMLElement
  const speedValue = (id: string) => byId(id).querySelector('b')!

  const steps: Array<() => Promise<void>> = [
    // Rename the script on the laptop; the phone's list follows.
    async () => {
      const title = firstChild('sk-L1')
      title.classList.add('sk-typing')
      await wait(700)
      title.textContent = syncCopy.renamed
      title.classList.remove('sk-typing')
      flash(byId('sk-L1'))
      await cross(true, syncCopy.toPhone, () => {
        firstChild('sk-P1').textContent = syncCopy.renamed
        flash(byId('sk-P1'))
      })
    },
    // Change the speed on the phone; the laptop follows.
    async () => {
      const phoneSpeed = byId('sk-Ps')
      phoneSpeed.classList.add('hot')
      phoneSpeed.querySelector('b')!.textContent = '140'
      await wait(300)
      await cross(false, syncCopy.speedFromPhone, () => {
        const laptopSpeed = byId('sk-Ls')
        laptopSpeed.classList.add('hot')
        laptopSpeed.querySelector('b')!.textContent = '140'
        setTimeout(() => {
          laptopSpeed.classList.remove('hot')
          phoneSpeed.classList.remove('hot')
        }, 700)
      })
    },
    // Open another script on the phone; the laptop selects it too.
    async () => {
      for (const device of ['L', 'P']) byId('sk-' + device + '0').classList.remove('sel')
      byId('sk-P2').classList.add('sel')
      flash(byId('sk-P2'))
      await wait(300)
      await cross(false, syncCopy.openedOnPhone, () => {
        byId('sk-L2').classList.add('sel')
        flash(byId('sk-L2'))
      })
    },
    // Reset both devices for the next round.
    async () => {
      await wait(300)
      for (const device of ['L', 'P']) {
        firstChild('sk-' + device + '1').textContent = syncCopy.items[1]![0]!
        byId('sk-' + device + '2').classList.remove('sel')
        byId('sk-' + device + '0').classList.add('sel')
        speedValue('sk-' + device + 's').textContent = '120'
      }
    },
  ]

  let onScreen = true
  let step = 0
  new IntersectionObserver((entries) => {
    onScreen = entries[0]!.isIntersecting
  }).observe(visual)

  void (async function loop() {
    if (reducedMotion) return
    for (;;) {
      if (onScreen && !document.hidden) {
        await steps[step % steps.length]!()
        step++
        await wait(900)
      }
      else {
        await wait(400)
      }
    }
  })()
}
