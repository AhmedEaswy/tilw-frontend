/**
 * Feature 005: "format for reading" in the script editor (A1 `293:150`, A2). Loads credits, picks up a suggestion made
 * earlier (here or on another device, kept for 24 hours, US1 #9), and the tool's state and cost hint.
 */
import type { Ref } from 'vue'
import { roundCredits } from '~/services/ai/audio'

export function useFormatTool(id: Ref<string>) {
  const { t } = useI18n()
  const editor = useEditorStore()
  const ai = useAiStore()
  const { credits } = useAiText()

  onMounted(() => {
    if (ai.balance === null) ai.refreshCredits()
  })
  watch(() => [editor.status, id.value] as const, ([st, sid]) => {
    if (st === 'ready') void ai.loadSuggestion(sid).catch(() => {})
  }, { immediate: true })

  const state = computed(() => (ai.formatting[id.value] ? 'working' : ai.suggestions[id.value] ? 'waiting' : 'idle'))
  /** Feature 013: the most formatting can cost, priced by the server from the saved text. */
  const cost = ref<number | null>(null)
  // Asked again only when the saved text changed (not for a title or marks save); a late answer never replaces a newer one.
  let priced = ''
  let asked = 0
  watch(() => [editor.status, editor.saveState, id.value] as const, async ([st, saved, sid], old) => {
    if (sid !== old?.[2]) {
      cost.value = null
      priced = ''
    }
    if (st !== 'ready' || saved !== 'saved') return
    const key = `${sid}\n${editor.body}`
    if (key === priced) return
    priced = key
    const n = ++asked
    const e = await ai.estimate(sid).catch(() => null)
    if (n !== asked) return
    if (!e) {
      priced = ''
      return
    }
    if (sid === id.value) cost.value = e.credits
  }, { immediate: true })
  const hint = computed(() => {
    if (cost.value === null) return ''
    const shown = credits(cost.value)
    return ai.balance === null ? t('ai.tools.formatHintShort', { cost: shown }) : t('ai.tools.formatHint', { cost: shown, balance: roundCredits(ai.balance) })
  })
  return { state, hint }
}
