import { afterEach, describe, expect, it, vi } from 'vitest'
import { resetPwaInstall, usePwaInstall } from '~/composables/usePwaInstall'

// A minimal window: event target, navigator and a display-mode media query.
function fakeWindow(opts: { ua?: string; platform?: string; touch?: number; standalone?: boolean; navStandalone?: boolean } = {}) {
  const target = new EventTarget()
  const mq = Object.assign(new EventTarget(), { matches: !!opts.standalone })
  return {
    win: Object.assign(target, {
      navigator: {
        userAgent: opts.ua ?? 'Mozilla/5.0 (Windows NT 10.0) Chrome/140',
        platform: opts.platform ?? 'Win32',
        maxTouchPoints: opts.touch ?? 0,
        standalone: opts.navStandalone,
      },
      matchMedia: () => mq,
    }) as unknown as Window,
    mq,
  }
}

function promptEvent(outcome: 'accepted' | 'dismissed') {
  const e = new Event('beforeinstallprompt', { cancelable: true }) as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> }
  e.prompt = vi.fn(async () => {})
  e.userChoice = Promise.resolve({ outcome })
  return e
}

afterEach(() => resetPwaInstall())

describe('usePwaInstall', () => {
  it('can install only after the browser offers a prompt, and shows it once', async () => {
    const { win } = fakeWindow()
    const pwa = usePwaInstall(win)
    expect(pwa.canInstall.value).toBe(false)
    expect(await pwa.install()).toBe('unavailable')

    const e = promptEvent('accepted')
    win.dispatchEvent(e)
    expect(e.defaultPrevented).toBe(true) // no mini-infobar: the page shows its own button
    expect(pwa.canInstall.value).toBe(true)

    expect(await pwa.install()).toBe('accepted')
    expect(e.prompt).toHaveBeenCalledOnce()
    expect(pwa.canInstall.value).toBe(false)
    expect(await pwa.install()).toBe('unavailable')
  })

  it('reports a dismissed prompt', async () => {
    const { win } = fakeWindow()
    const pwa = usePwaInstall(win)
    win.dispatchEvent(promptEvent('dismissed'))
    expect(await pwa.install()).toBe('dismissed')
  })

  it('is standalone when launched installed, or once installed', () => {
    expect(usePwaInstall(fakeWindow({ standalone: true }).win).isStandalone.value).toBe(true)
    resetPwaInstall()
    expect(usePwaInstall(fakeWindow({ navStandalone: true }).win).isStandalone.value).toBe(true)
    resetPwaInstall()

    const { win } = fakeWindow()
    const pwa = usePwaInstall(win)
    win.dispatchEvent(promptEvent('accepted'))
    win.dispatchEvent(new Event('appinstalled'))
    expect(pwa.isStandalone.value).toBe(true)
    expect(pwa.canInstall.value).toBe(false)
  })

  it('follows the display-mode media query', () => {
    const { win, mq } = fakeWindow()
    const pwa = usePwaInstall(win)
    mq.dispatchEvent(Object.assign(new Event('change'), { matches: true }))
    expect(pwa.isStandalone.value).toBe(true)
  })

  it('detects iPhone and iPadOS (which reports a Mac with touch)', () => {
    expect(usePwaInstall(fakeWindow({ ua: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', platform: 'iPhone', touch: 5 }).win).isIos.value).toBe(true)
    resetPwaInstall()
    expect(usePwaInstall(fakeWindow({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', touch: 5 }).win).isIos.value).toBe(true)
    resetPwaInstall()
    expect(usePwaInstall(fakeWindow({ ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', touch: 0 }).win).isIos.value).toBe(false)
  })

  it('shares one state between callers', () => {
    const { win } = fakeWindow()
    const a = usePwaInstall(win)
    win.dispatchEvent(promptEvent('accepted'))
    expect(usePwaInstall(win).canInstall.value).toBe(true)
    expect(usePwaInstall(win)).toBe(a)
  })

  it('is inert without a window (server render)', async () => {
    const pwa = usePwaInstall(undefined)
    expect([pwa.canInstall.value, pwa.isStandalone.value, pwa.isIos.value]).toEqual([false, false, false])
    expect(await pwa.install()).toBe('unavailable')
  })
})
