import { readonly, ref, type Ref } from 'vue'

/** Chrome / Edge / Android's install event (not in the DOM typings). */
export interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallOutcome = 'accepted' | 'dismissed' | 'unavailable'

export interface PwaInstall {
  /** The browser offered an install prompt (Chromium); `install()` shows it. */
  canInstall: Readonly<Ref<boolean>>
  /** Already running as the installed app. */
  isStandalone: Readonly<Ref<boolean>>
  /** iPhone / iPad: no install prompt, the person adds it from Safari's Share menu. */
  isIos: Readonly<Ref<boolean>>
  install: () => Promise<InstallOutcome>
}

let shared: PwaInstall | null = null

/**
 * PWA install state, shared by every caller: listens once for `beforeinstallprompt` (kept for later, so the browser's
 * own mini-infobar doesn't show) and `appinstalled`. On the server everything is false.
 */
export function usePwaInstall(win: Window | undefined = typeof window === 'undefined' ? undefined : window): PwaInstall {
  if (!win) return create(undefined)
  return (shared ??= create(win))
}

/** Tests: forget the shared state. */
export function resetPwaInstall() {
  shared = null
}

function create(win: Window | undefined): PwaInstall {
  const canInstall = ref(false)
  const isStandalone = ref(false)
  const isIos = ref(false)
  let deferred: BeforeInstallPromptEvent | null = null

  if (win) {
    const nav = win.navigator as Navigator & { standalone?: boolean }
    // iPadOS reports itself as a Mac; a touch screen gives it away.
    isIos.value = /iphone|ipad|ipod/i.test(nav.userAgent) || (nav.platform === 'MacIntel' && (nav.maxTouchPoints ?? 0) > 1)
    const standalone = win.matchMedia?.('(display-mode: standalone)')
    isStandalone.value = !!standalone?.matches || nav.standalone === true
    standalone?.addEventListener?.('change', (e) => {
      isStandalone.value = (e as MediaQueryListEvent).matches
    })
    win.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault()
      deferred = e as BeforeInstallPromptEvent
      canInstall.value = true
    })
    win.addEventListener('appinstalled', () => {
      deferred = null
      canInstall.value = false
      isStandalone.value = true
    })
  }

  async function install(): Promise<InstallOutcome> {
    const e = deferred
    if (!e) return 'unavailable'
    // A prompt can be shown once.
    deferred = null
    canInstall.value = false
    await e.prompt()
    const { outcome } = await e.userChoice
    return outcome
  }

  return { canInstall: readonly(canInstall), isStandalone: readonly(isStandalone), isIos: readonly(isIos), install }
}
