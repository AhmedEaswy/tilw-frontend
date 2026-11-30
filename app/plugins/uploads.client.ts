/**
 * Release 2 (US3): run the upload queue for whoever is signed in, whatever the layout. The recording studio uses the
 * `reader` layout, so starting it from the app layout alone left takes recorded after opening the studio directly
 * (or reloading it) out of auto sync.
 *
 * The queue (Drive, IndexedDB) is loaded the first time the studio (/app/**) opens, not on the landing or the public
 * pages: it is a dynamic import, so it stays out of their entry graph. Once started it keeps running like before.
 */
const isStudio = (path: string) => path === '/app' || path.startsWith('/app/')

export default defineNuxtPlugin((nuxtApp) => {
  let booted = false

  async function boot() {
    if (booted) return
    booted = true
    const { useUploadsStore } = await import('~/stores/uploads')
    nuxtApp.runWithContext(() => {
      const auth = useAuthStore()
      const uploads = useUploadsStore()
      watch(() => auth.user?.id, (id) => {
        void Promise.resolve(nuxtApp.runWithContext(() => (id ? uploads.start(id) : uploads.stop()))).catch(() => {})
      }, { immediate: true })
      // Back online: uploads that failed on the network go again without the person tapping Retry.
      window.addEventListener('online', () => {
        if (!auth.user?.id) return
        void Promise.resolve(nuxtApp.runWithContext(() => uploads.online())).catch(() => {})
      })
    })
  }

  if (isStudio(window.location.pathname)) {
    void boot()
    return
  }
  const router = useRouter()
  const off = router.afterEach((to) => {
    if (!isStudio(to.path)) return
    off()
    void boot()
  })
})
