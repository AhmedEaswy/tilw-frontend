/**
 * A new service worker is waiting (plugins/pwa.client.ts). `apply()` activates it and reloads the page.
 * The plugin announces it with a toast; a Reload button can call `apply()` once the toast supports actions.
 */
let updater: ((reload?: boolean) => Promise<void>) | null = null

export function setPwaUpdater(fn: ((reload?: boolean) => Promise<void>) | null) {
  updater = fn
}

export function usePwaUpdate() {
  const needRefresh = useState('pwa:need-refresh', () => false)
  async function apply() {
    if (updater) await updater(true)
    else if (import.meta.client) window.location.reload()
  }
  return { needRefresh, apply }
}
