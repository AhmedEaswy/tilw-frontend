/** An optional button on a toast (e.g. "Reload" on the update-ready toast). Running it also closes the toast. */
export interface ToastAction {
  label: string
  run: () => void | Promise<void>
}

export interface Toast {
  id: number
  text: string
  tone: 'success' | 'error' | 'info'
  action?: ToastAction
}

let seq = 0

/** App-wide toast queue. Feedback appears at the bottom and clears itself after a few seconds. */
export function useToast() {
  const toasts = useState<Toast[]>('toasts', () => [])

  function dismiss(id: number) {
    toasts.value = toasts.value.filter(t => t.id !== id)
  }
  function show(text: string, tone: Toast['tone'] = 'success', ms = 4000, action?: ToastAction) {
    const id = ++seq
    toasts.value = [...toasts.value.slice(-2), action ? { id, text, tone, action } : { id, text, tone }]
    if (import.meta.client) setTimeout(() => dismiss(id), ms)
    return id
  }
  /** Runs a toast's action and closes the toast. */
  function act(toast: Toast) {
    dismiss(toast.id)
    void Promise.resolve(toast.action?.run()).catch(() => {})
  }
  return { toasts, show, dismiss, act }
}
