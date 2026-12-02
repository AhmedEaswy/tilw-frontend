// Ported from the tilwprompter v4 artifact (join script).
import type { LandingCopy } from '~/content/landing'
import { byId, easeInOut, prefersReducedMotion } from './dom'

export interface JoinOptions {
  /** Adds the email to the waitlist (pages/index.vue passes the waitlist port). */
  join?: (email: string) => Promise<unknown>
}

/**
 * The waitlist band: a beam runs from the heading's final "." to the request button, and a dot travels along it while
 * the visitor types. The form submits through `opts.join`.
 */
export default function initJoin(copy: LandingCopy, opts: JoinOptions = {}) {
  if (!byId('jn-band')) return
  const reducedMotion = prefersReducedMotion()
  const band = byId('jn-band')
  const beamPath = byId<SVGPathElement>('jn-path')
  const beamSvg = byId<SVGSVGElement>('jn-beam')
  const headingDot = byId('jn-dot')
  const requestButton = byId<HTMLButtonElement>('jn-go')
  const emailInput = byId<HTMLInputElement>('jn-email')
  const card = byId('jn-card')

  /* the line starts at the heading's final "." and ends at the request button */
  function layout() {
    if (card.classList.contains('sent')) {
      beamPath.removeAttribute('d')
      return
    }
    const b = band.getBoundingClientRect()
    const d = headingDot.getBoundingClientRect()
    const g = requestButton.getBoundingClientRect()
    const x1 = d.left - b.left + d.width * 0.35
    const y1 = d.bottom - b.top - d.height * 0.28
    // On narrow screens the button sits under the heading, so the curve drops down instead of running across.
    const stacked = g.top > d.bottom + 20 && Math.abs(g.left - d.left) < b.width * 0.5
    const ltr = getComputedStyle(band).direction === 'ltr'
    const x2 = stacked ? g.left - b.left + g.width * (ltr ? 0.2 : 0.8) : (ltr ? g.left : g.right) - b.left
    const y2 = stacked ? g.top - b.top : g.top - b.top + g.height / 2
    const c1 = stacked ? `${x1} ${y1 + (y2 - y1) * 0.5}` : `${x1 - (x1 - x2) * 0.35} ${y1}`
    const c2 = stacked ? `${x2} ${y2 - (y2 - y1) * 0.4}` : `${x2 + (x1 - x2) * 0.35} ${y2}`
    beamPath.setAttribute('d', `M${x1} ${y1} C ${c1}, ${c2}, ${x2} ${y2}`)
  }
  new ResizeObserver(layout).observe(band)
  if (document.fonts) void document.fonts.ready.then(layout)
  layout()

  let busy = false
  /** One dot along the beam; the button "catches" it. */
  function send() {
    if (busy || reducedMotion || !beamPath.getAttribute('d')) return
    busy = true
    const length = beamPath.getTotalLength()
    const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle')
    dot.setAttribute('r', '4.5')
    beamSvg.appendChild(dot)
    const t0 = performance.now()
    const frame = (t: number) => {
      const k = Math.min(1, (t - t0) / 900)
      const point = beamPath.getPointAtLength(length * easeInOut(k))
      dot.setAttribute('cx', String(point.x))
      dot.setAttribute('cy', String(point.y))
      if (k < 1) {
        requestAnimationFrame(frame)
      }
      else {
        dot.remove()
        busy = false
        requestButton.classList.add('hit')
        setTimeout(() => requestButton.classList.remove('hit'), 280)
      }
    }
    frame(t0)
  }

  let onScreen = true
  new IntersectionObserver((entries) => {
    onScreen = entries[0]!.isIntersecting
  }).observe(band)
  emailInput.addEventListener('input', () => {
    emailInput.removeAttribute('aria-invalid')
    byId('jn-err').textContent = ''
    send()
  })
  setInterval(() => {
    if (onScreen && !document.hidden) send()
  }, 3000)

  /* Submits to the waitlist port (passed in by pages/index.vue); shows the done state only after it succeeds. */
  let submitting = false
  byId('jn-form').addEventListener('submit', async (e) => {
    e.preventDefault()
    if (submitting) return
    const ok = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailInput.value.trim())
    emailInput.setAttribute('aria-invalid', String(!ok))
    byId('jn-err').textContent = ok ? '' : copy.join.badEmail
    if (!ok) return
    submitting = true
    requestButton.setAttribute('aria-busy', 'true')
    requestButton.disabled = true
    try {
      if (opts.join) await opts.join(emailInput.value.trim())
      card.classList.add('sent')
      layout()
    }
    catch {
      byId('jn-err').textContent = copy.join.failed
    }
    finally {
      submitting = false
      requestButton.removeAttribute('aria-busy')
      requestButton.disabled = false
    }
  })
}
