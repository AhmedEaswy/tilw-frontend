/**
 * The alert that voice features (dictation, follow my voice) need Chrome, Edge or Safari. Shown when the browser has
 * no Web Speech API, or has one that nothing serves (Brave, Opera). One dialog for the whole app (app.vue).
 */
export function useVoiceBrowserAlert() {
  const isOpen = useState('voice-browser-alert', () => false)
  return {
    isOpen,
    show: () => (isOpen.value = true),
    close: () => (isOpen.value = false),
  }
}
