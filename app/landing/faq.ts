// Ported from the tilwprompter v4 artifact (faq script).
import type { LandingCopy } from '~/content/landing'
import { byId, prefersReducedMotion } from './dom'

type DeviceKey = 'lap' | 'ios' | 'and'

interface Device {
  key: DeviceKey
  name: string
  /** Browser badges shown beside the name (HTML). */
  tag: string
  steps: string[]
  /** How many illustration stages the install animation cycles through. */
  stages: number
}

/** The FAQ list and the "add it to your device" cards, each with a small looping install animation. */
export default function initFaq(copy: LandingCopy) {
  const deviceCopy = copy.faq.devices

  if (!byId('fq-cards')) return
  const reducedMotion = prefersReducedMotion()
  const PLUS_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
  const questions = copy.faq.questions
  byId('fq-faq').innerHTML = questions
    .map(([question, answer], i) => `<details${i === 0 ? ' open' : ''}><summary><span class="fq-pm">${PLUS_ICON}</span><span>${question}</span></summary><p class="fq-ans">${answer}</p></details>`)
    .join('')

  const badge = (text: string) => `<span class="fq-bb">${text}</span>`
  const devices: Device[] = [
    { key: 'lap', name: deviceCopy.computer, tag: badge('Chrome') + ' ' + badge('Edge'), steps: deviceCopy.computerSteps, stages: 3 },
    { key: 'ios', name: deviceCopy.ios, tag: badge('Safari'), steps: deviceCopy.iosSteps, stages: 4 },
    { key: 'and', name: 'Android', tag: badge('Chrome'), steps: deviceCopy.androidSteps, stages: 4 },
  ]
  const SYMBOL = '<img src="/assets/logo-symbol-stage.svg" width="23" height="21" alt="">'
  const PAGE = `<div class="fq-pg"><span class="fq-mini">${SYMBOL}</span><span class="fq-ln fq-cue"></span><span class="fq-ln" style="width:80%"></span><span class="fq-ln" style="width:60%"></span></div>`
  const HOME_SCREEN = `<div class="fq-home">${'<i></i>'.repeat(4)}<i class="fq-app">${SYMBOL}</i>${'<i></i>'.repeat(4)}</div>`
  const ADDRESS = '<span class="fq-typed">app.tilwprompter.com</span>'

  /** The illustration for one device: a laptop browser, an iPhone with Safari's share sheet, or an Android phone. */
  function illustration(key: DeviceKey): string {
    if (key === 'lap') return `<div class="fq-ill fq-lap" data-s="1"><div class="fq-bz"><div class="fq-scr">
    <div class="fq-bbar"><span class="fq-d3"><i></i><i></i><i></i></span><span class="fq-url">${ADDRESS}<span class="fq-inst"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 7v6M9 10l3 3 3-3"/></svg><span class="fq-ring fq-keep" style="inset:-3px"></span></span></span><span class="fq-kebab">⋮</span></div>
    ${PAGE}<div class="fq-pop"><b>${deviceCopy.installAsk}</b>tilwprompter<div class="fq-row"><span class="fq-go">${deviceCopy.install}</span><span>${deviceCopy.cancel}</span></div></div>
    <div class="fq-dock"><i></i><i></i><i class="fq-app">${SYMBOL}</i><i></i></div></div></div><div class="fq-base"></div></div>`
    if (key === 'ios') return `<div class="fq-ill fq-ios" data-s="1"><div class="fq-ph"><div class="fq-sc">${PAGE}
    <div class="fq-ub">${ADDRESS}</div>
    <div class="fq-tb"><i></i><i></i><span class="fq-share"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M8 7l4-4 4 4M5 12v8h14v-8"/></svg><span class="fq-ring" style="inset:-4px"></span></span><i></i><i></i></div>
    <div class="fq-sheet"><span>${deviceCopy.copy}</span><span class="fq-go">${deviceCopy.addHome} <b>+</b></span><span>${deviceCopy.bookmark}</span></div>${HOME_SCREEN}</div></div></div>`
    return `<div class="fq-ill fq-and" data-s="1"><div class="fq-ph"><div class="fq-sc">
    <div class="fq-atop"><span class="fq-url">${ADDRESS}</span><span class="fq-kebab">⋮<span class="fq-ring" style="inset:-5px -3px"></span></span></div>${PAGE}
    <div class="fq-menu"><span>${deviceCopy.newTab}</span><span class="fq-go">${deviceCopy.installApp}</span><span>${deviceCopy.settings}</span></div>${HOME_SCREEN}</div></div></div>`
  }

  const cards = byId('fq-cards')
  cards.innerHTML = devices
    .map((device) => `<article class="fq-card"><div class="fq-art">${illustration(device.key)}</div><div class="fq-txt"><h4>${device.name} ${device.tag}</h4><ol class="fq-steps">${device.steps.map((step) => `<li><span>${step}</span></li>`).join('')}</ol></div></article>`)
    .join('')
  const illustrations = [...cards.querySelectorAll<HTMLElement>('.fq-ill')]

  /** Shows one stage; going back to stage 1 restarts the address-typing animation. */
  function setStage(el: HTMLElement, stage: number) {
    el.dataset.s = String(stage)
    if (stage === 1) {
      el.querySelectorAll<HTMLElement>('.fq-typed').forEach((typed) => {
        typed.style.animation = 'none'
        void typed.offsetWidth
        typed.style.animation = ''
      })
    }
  }

  let onScreen = true
  new IntersectionObserver((entries) => {
    onScreen = entries[0]!.isIntersecting
  }).observe(cards)

  illustrations.forEach((el, i) => {
    const lastStage = devices[i]!.stages
    let stage = reducedMotion ? lastStage : 1
    setStage(el, stage)
    if (reducedMotion) return
    // Staggered so the three cards don't change in step.
    setTimeout(() => setInterval(() => {
      if (document.hidden || !onScreen) return
      stage = stage >= lastStage ? 1 : stage + 1
      setStage(el, stage)
    }, 1500), i * 450)
  })
}
