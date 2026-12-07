/**
 * Feature 008 (v1, browser): the prompter in an always-on-top window through Document Picture-in-Picture (Chrome and
 * Edge desktop). The window only shows; the page keeps the engine, settings, voice follow and phone link, and teleports
 * its FloatingMonitor into `body`. The tab's stylesheets are copied in (and kept in step while the window is open, as dev
 * builds add styles late), with the page's `dir`, `lang`, theme and colour scheme.
 *
 * The window must be opened from a click (user activation). Closing it, leaving the page or closing the tab ends it.
 * The browser places the window; we only ask for a size. It shows in "entire screen" shares (spec 008, share chip).
 */
import { computed, getCurrentInstance, onBeforeUnmount, onMounted, reactive, ref, shallowRef } from 'vue'

interface DocumentPictureInPicture {
  requestWindow(o?: { width?: number; height?: number; disallowReturnToOpener?: boolean }): Promise<Window>
  readonly window: Window | null
}

/**
 * The window's two looks (spec 008): A "Mini monitor" (the rehearsal reader, small) and B "Cue strip" (a wide, short
 * strip under the camera with the line to say and the next one). Chosen in the window's settings; saved on this device.
 */
export type FloatStyle = 'monitor' | 'strip'
export const FLOAT_STYLES: readonly FloatStyle[] = ['monitor', 'strip']
/** The size each look opens at. */
export const FLOAT_SIZES: Record<FloatStyle, { width: number; height: number }> = {
  monitor: { width: 480, height: 262 },
  strip: { width: 720, height: 134 },
}
/** The first size the window asks for (design A, "Mini monitor"). */
export const FLOAT_SIZE = FLOAT_SIZES.monitor

export const FLOAT_STYLE_KEY = 'tilw:floatstyle'

/** Client-only state (the window exists only in a browser), read from storage on first use. */
const savedStyle = ref<FloatStyle | null>(null)

/** The saved look of the floating window (this device only, like the voice follow switch). */
export function useFloatStyle() {
  const style = computed<FloatStyle>(() => {
    if (savedStyle.value) return savedStyle.value
    if (typeof window === 'undefined') return 'monitor'
    try {
      return localStorage.getItem(FLOAT_STYLE_KEY) === 'strip' ? 'strip' : 'monitor'
    } catch {
      return 'monitor'
    }
  })
  return computed<FloatStyle>({
    get: () => style.value,
    set: (v) => {
      savedStyle.value = v
      try {
        localStorage.setItem(FLOAT_STYLE_KEY, v)
      } catch {
        // Private mode: the choice lasts for this visit only.
      }
    },
  })
}

/**
 * Spec 011: how solid the floating window's background and the record bar are, 30–100 %. Interacting brings them to
 * 100 % for a moment. Kept on this device; 50 % by default.
 */
export const FLOAT_OPACITY_KEY = 'tilw:floatopacity'
export const FLOAT_OPACITY_DEFAULT = 50
export const FLOAT_OPACITY_MIN = 30
const savedOpacity = ref<number | null>(null)

export function clampOpacity(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v)
  if (!Number.isFinite(n)) return FLOAT_OPACITY_DEFAULT
  return Math.round(Math.min(100, Math.max(FLOAT_OPACITY_MIN, n)))
}

export function useFloatOpacity() {
  const value = computed<number>(() => {
    if (savedOpacity.value !== null) return savedOpacity.value
    if (typeof window === 'undefined') return FLOAT_OPACITY_DEFAULT
    try {
      const raw = localStorage.getItem(FLOAT_OPACITY_KEY)
      return raw === null ? FLOAT_OPACITY_DEFAULT : clampOpacity(raw)
    } catch {
      return FLOAT_OPACITY_DEFAULT
    }
  })
  return computed<number>({
    get: () => value.value,
    set: (v) => {
      savedOpacity.value = clampOpacity(v)
      try {
        localStorage.setItem(FLOAT_OPACITY_KEY, String(savedOpacity.value))
      } catch {
        // Private mode: lasts for this visit.
      }
    },
  })
}

function pipApi(): DocumentPictureInPicture | null {
  if (typeof window === 'undefined') return null
  return (window as Window & { documentPictureInPicture?: DocumentPictureInPicture }).documentPictureInPicture ?? null
}

/** True where the browser can open a floating window (not on phones or in Safari / Firefox today). */
export function floatingSupported(): boolean {
  return pipApi() !== null
}

const MIRRORED_ATTRS = ['dir', 'lang', 'data-theme', 'class', 'style']

function isStyleNode(n: Node): n is HTMLStyleElement | HTMLLinkElement {
  return n instanceof HTMLStyleElement || (n instanceof HTMLLinkElement && n.rel === 'stylesheet')
}

export function useFloatingPrompter(o: { title?: () => string } = {}) {
  const supported = ref(false)
  /** The floating window while it is open. */
  const win = shallowRef<Window | null>(null)
  /** Where FloatingMonitor teleports to. */
  const body = shallowRef<HTMLElement | null>(null)
  /** The window's inner size, kept current while the user resizes it. */
  const size = reactive({ width: 0, height: 0 })
  const open = computed(() => win.value !== null)

  let stopMirror: (() => void) | undefined

  // Known on the client only, so server and first client render agree.
  if (getCurrentInstance()) onMounted(() => (supported.value = floatingSupported()))
  else supported.value = floatingSupported()

  function copyStyles(target: Document) {
    const copies = new Map<Node, Node>()
    const add = (n: Node) => {
      if (!isStyleNode(n) || copies.has(n)) return
      const c = n.cloneNode(true)
      copies.set(n, c)
      target.head.append(c)
    }
    document.head.querySelectorAll('style, link[rel="stylesheet"]').forEach(add)
    // Dev builds (and lazy chunks) add or replace styles after the window opens.
    const heads = new MutationObserver((list) => {
      for (const m of list) {
        m.addedNodes.forEach(add)
        m.removedNodes.forEach((n) => {
          copies.get(n)?.parentNode?.removeChild(copies.get(n)!)
          copies.delete(n)
        })
        if (m.type === 'characterData' || m.type === 'childList') {
          const host = m.target.parentNode === document.head ? m.target : m.target.parentNode
          if (host instanceof HTMLStyleElement && copies.has(host)) (copies.get(host) as HTMLStyleElement).textContent = host.textContent
        }
      }
    })
    heads.observe(document.head, { childList: true, subtree: true, characterData: true })

    const root = document.documentElement
    const sync = () => {
      for (const a of MIRRORED_ATTRS) {
        const v = root.getAttribute(a)
        if (v === null) target.documentElement.removeAttribute(a)
        else target.documentElement.setAttribute(a, v)
      }
    }
    sync()
    const attrs = new MutationObserver(sync)
    attrs.observe(root, { attributes: true, attributeFilter: MIRRORED_ATTRS })
    return () => {
      heads.disconnect()
      attrs.disconnect()
    }
  }

  function measure() {
    const w = win.value
    if (!w) return
    size.width = w.innerWidth
    size.height = w.innerHeight
  }

  function cleanup() {
    stopMirror?.()
    stopMirror = undefined
    win.value?.removeEventListener('resize', measure)
    win.value = null
    body.value = null
  }

  /** Opens the window (or brings the open one forward). Call from a click. Returns false when the browser refused. */
  async function openWindow(want: { width: number; height: number } = FLOAT_SIZE): Promise<boolean> {
    if (win.value) {
      win.value.focus()
      return true
    }
    const api = pipApi()
    if (!api) return false
    let pip: Window
    try {
      pip = await api.requestWindow({ ...want, disallowReturnToOpener: false })
    } catch {
      return false
    }
    const doc = pip.document
    doc.title = o.title?.() ?? document.title
    // The window's document is about:blank: root-relative urls (glyph masks, fonts) resolve against the app.
    const base = doc.createElement('base')
    base.href = document.baseURI
    doc.head.append(base)
    stopMirror = copyStyles(doc)
    doc.body.classList.add('floating-body')
    const mount = doc.createElement('div')
    mount.className = 'floating-mount'
    doc.body.append(mount)
    pip.addEventListener('pagehide', cleanup, { once: true })
    pip.addEventListener('resize', measure)
    win.value = pip
    body.value = mount
    measure()
    return true
  }

  function close() {
    const w = win.value
    cleanup()
    w?.close()
  }

  /**
   * Resizes the window by `dx`, `dy` (the settings menu needs height). Needs the click's user activation inside the
   * window; returns false when the browser refuses (the menu then scrolls).
   */
  async function resizeBy(dx: number, dy = 0): Promise<boolean> {
    const w = win.value
    if (!w) return false
    const before = w.innerWidth
    const beforeH = w.innerHeight
    try {
      w.resizeBy(dx, dy)
    } catch {
      return false
    }
    // The call may be ignored without an error, and the new size arrives a little later.
    await new Promise(r => setTimeout(r, 150))
    measure()
    return (dx === 0 && dy === 0) || w.innerWidth !== before || w.innerHeight !== beforeH
  }

  /** Sets the window's inner size (switching the look). Same rules and answer as `resizeBy`. */
  async function resizeTo(want: { width: number; height: number }): Promise<boolean> {
    const w = win.value
    if (!w) return false
    return resizeBy(want.width - w.innerWidth, want.height - w.innerHeight)
  }

  if (getCurrentInstance()) onBeforeUnmount(close)

  return { supported, win, body, size, open, openWindow, close, resizeBy, resizeTo }
}

export type FloatingPrompter = ReturnType<typeof useFloatingPrompter>
