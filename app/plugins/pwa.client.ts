/// <reference types="@unplugin-pwa/core/vanillajs" />
/**
 * Registers the service worker (@vite-pwa/nuxt, generateSW, registerType 'prompt'). Off the landing's critical path:
 * after `load`, when the browser is idle, and the register code itself is a separate chunk (dynamic import).
 * A waiting update is announced with a toast whose Reload button activates it (usePwaUpdate().apply); otherwise it
 * activates on the next visit.
 */
export default defineNuxtPlugin((nuxtApp) => {
  if (import.meta.dev || !('serviceWorker' in navigator)) return

  async function register() {
    const { registerSW } = await import('virtual:pwa-register')
    const update = registerSW({
      immediate: true,
      onNeedRefresh() {
        nuxtApp.runWithContext(() => {
          const pwa = usePwaUpdate()
          pwa.needRefresh.value = true
          const { t } = nuxtApp.$i18n as unknown as { t: (k: string) => string }
          useToast().show(t('pwa.updateReady'), 'info', 15000, { label: t('pwa.reload'), run: pwa.apply })
        })
      },
    })
    setPwaUpdater(update)
  }

  const idle = () => {
    const run = () => void register().catch(() => {})
    if ('requestIdleCallback' in window) window.requestIdleCallback(run, { timeout: 5000 })
    else setTimeout(run, 2000)
  }
  if (document.readyState === 'complete') idle()
  else window.addEventListener('load', idle, { once: true })
})
