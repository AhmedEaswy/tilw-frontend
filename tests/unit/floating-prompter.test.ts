// @vitest-environment happy-dom
import { Window as HappyWindow } from 'happy-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FLOAT_SIZE, FLOAT_SIZES, FLOAT_STYLE_KEY, floatingSupported, useFloatStyle, useFloatingPrompter } from '~/composables/useFloatingPrompter'

/** A second document standing in for the Picture-in-Picture window. */
function fakePip(o: { resizes?: boolean } = {}) {
  const pip = new HappyWindow({ width: FLOAT_SIZE.width, height: FLOAT_SIZE.height }) as unknown as Window
  pip.resizeBy = vi.fn((dx: number, dy: number) => {
    if (!o.resizes) return
    Object.defineProperty(pip, 'innerWidth', { value: pip.innerWidth + dx, configurable: true })
    Object.defineProperty(pip, 'innerHeight', { value: pip.innerHeight + dy, configurable: true })
  })
  pip.close = vi.fn()
  return pip
}

function stubApi(pip: Window | Error) {
  const requestWindow = vi.fn(async () => {
    if (pip instanceof Error) throw pip
    return pip
  })
  vi.stubGlobal('documentPictureInPicture', { requestWindow, window: null })
  ;(window as unknown as { documentPictureInPicture: unknown }).documentPictureInPicture = { requestWindow, window: null }
  return requestWindow
}

afterEach(() => {
  vi.unstubAllGlobals()
  delete (window as unknown as { documentPictureInPicture?: unknown }).documentPictureInPicture
  document.head.innerHTML = ''
  document.documentElement.removeAttribute('dir')
})

describe('useFloatingPrompter', () => {
  it('is unsupported without Document Picture-in-Picture, and opening does nothing', async () => {
    expect(floatingSupported()).toBe(false)
    const f = useFloatingPrompter()
    expect(f.supported.value).toBe(false)
    expect(await f.openWindow()).toBe(false)
    expect(f.open.value).toBe(false)
  })

  it('opens at the design size, copies styles, direction and a base url, and mounts a target', async () => {
    const style = document.createElement('style')
    style.textContent = '.a{color:red}'
    document.head.append(style)
    document.documentElement.setAttribute('dir', 'rtl')
    document.documentElement.setAttribute('lang', 'ar')
    const pip = fakePip()
    const requestWindow = stubApi(pip)

    const f = useFloatingPrompter({ title: () => 'Script · tilwprompter' })
    expect(f.supported.value).toBe(true)
    expect(await f.openWindow()).toBe(true)

    expect(requestWindow).toHaveBeenCalledWith(expect.objectContaining(FLOAT_SIZE))
    const doc = pip.document
    expect(doc.title).toBe('Script · tilwprompter')
    expect(doc.head.querySelector('base')).not.toBeNull()
    expect(doc.head.querySelector('style')?.textContent).toBe('.a{color:red}')
    expect(doc.documentElement.getAttribute('dir')).toBe('rtl')
    expect(doc.documentElement.getAttribute('lang')).toBe('ar')
    expect(f.body.value?.ownerDocument).toBe(doc)
    expect(f.size.width).toBe(FLOAT_SIZE.width)
  })

  it('keeps styles and the theme in step while open', async () => {
    const pip = fakePip()
    stubApi(pip)
    const f = useFloatingPrompter()
    await f.openWindow()

    const late = document.createElement('style')
    late.textContent = '.late{}'
    document.head.append(late)
    document.documentElement.setAttribute('data-theme', 'dark')
    await new Promise(r => setTimeout(r, 0))

    expect([...pip.document.head.querySelectorAll('style')].map(s => s.textContent)).toContain('.late{}')
    expect(pip.document.documentElement.getAttribute('data-theme')).toBe('dark')
  })

  it('opening again focuses the open window instead of a second one', async () => {
    const pip = fakePip()
    const requestWindow = stubApi(pip)
    pip.focus = vi.fn()
    const f = useFloatingPrompter()
    await f.openWindow()
    await f.openWindow()
    expect(requestWindow).toHaveBeenCalledOnce()
    expect(pip.focus).toHaveBeenCalledOnce()
  })

  it('reports a refused window', async () => {
    stubApi(new Error('NotAllowedError'))
    const f = useFloatingPrompter()
    expect(await f.openWindow()).toBe(false)
    expect(f.open.value).toBe(false)
  })

  it('ends when the window closes itself (pagehide) and when closed from the page', async () => {
    const pip = fakePip()
    stubApi(pip)
    const f = useFloatingPrompter()
    await f.openWindow()
    pip.dispatchEvent(new Event('pagehide'))
    expect(f.open.value).toBe(false)
    expect(f.body.value).toBeNull()

    const again = fakePip()
    stubApi(again)
    await f.openWindow()
    f.close()
    expect(again.close).toHaveBeenCalledOnce()
    expect(f.open.value).toBe(false)
  })

  it('tracks the size the user drags the window to', async () => {
    const pip = fakePip()
    stubApi(pip)
    const f = useFloatingPrompter()
    await f.openWindow()
    Object.defineProperty(pip, 'innerWidth', { value: 700, configurable: true })
    Object.defineProperty(pip, 'innerHeight', { value: 400, configurable: true })
    pip.dispatchEvent(new Event('resize'))
    expect(f.size).toEqual({ width: 700, height: 400 })
  })

  it('says whether the browser let the settings sidebar widen the window', async () => {
    const grows = fakePip({ resizes: true })
    stubApi(grows)
    const f = useFloatingPrompter()
    await f.openWindow()
    expect(await f.resizeBy(310)).toBe(true)
    expect(f.size.width).toBe(FLOAT_SIZE.width + 310)
    f.close()

    const stuck = fakePip({ resizes: false })
    stubApi(stuck)
    await f.openWindow()
    expect(await f.resizeBy(310)).toBe(false)
  })

  it('opens at the size of the saved look and resizes to the other look', async () => {
    const pip = fakePip({ resizes: true })
    const requestWindow = stubApi(pip)
    const f = useFloatingPrompter()
    await f.openWindow(FLOAT_SIZES.strip)
    expect(requestWindow).toHaveBeenCalledWith(expect.objectContaining(FLOAT_SIZES.strip))
    Object.defineProperty(pip, 'innerWidth', { value: FLOAT_SIZES.strip.width, configurable: true })
    Object.defineProperty(pip, 'innerHeight', { value: FLOAT_SIZES.strip.height, configurable: true })
    expect(await f.resizeTo(FLOAT_SIZES.monitor)).toBe(true)
    expect(pip.resizeBy).toHaveBeenCalledWith(FLOAT_SIZES.monitor.width - FLOAT_SIZES.strip.width, FLOAT_SIZES.monitor.height - FLOAT_SIZES.strip.height)
    expect(f.size).toEqual({ ...FLOAT_SIZES.monitor })
  })
})

describe('useFloatStyle', () => {
  it('starts as the monitor and keeps the choice on this device', () => {
    localStorage.removeItem(FLOAT_STYLE_KEY)
    const style = useFloatStyle()
    expect(style.value).toBe('monitor')
    style.value = 'strip'
    expect(localStorage.getItem(FLOAT_STYLE_KEY)).toBe('strip')
    expect(useFloatStyle().value).toBe('strip')
  })
})
