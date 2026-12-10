/**
 * Feature 005: "format for reading" in the script editor (A1 `293:150`, A2). Loads credits, picks up a suggestion made
 * earlier (here or on another device, kept for 24 hours, US1 #9), and the tool's state. No cost is shown before a run:
 * a format is charged what the provider billed.
 */
import type { Ref } from 'vue'

export function useFormatTool(id: Ref<string>) {
  const editor = useEditorStore()
  const ai = useAiStore()

  onMounted(() => {
    if (ai.balance === null) ai.refreshCredits()
  })
  watch(() => [editor.status, id.value] as const, ([st, sid]) => {
    if (st === 'ready') void ai.loadSuggestion(sid).catch(() => {})
  }, { immediate: true })

  const state = computed(() => (ai.formatting[id.value] ? 'working' : ai.suggestions[id.value] ? 'waiting' : 'idle'))
  return { state }
}
