/**
 * Feature 005: "format for reading" in the script editor (A1 `293:150`, A2). Loads credits and the person's own key,
 * picks up a suggestion made earlier (here or on another device, kept for 24 hours, US1 #9), and the tool's state and
 * cost hint.
 */
import type { Ref } from 'vue'
import { creditsForWords, roundCredits } from '~/services/ai/audio'
import { AI_RULES } from '~/services/types'

export function useFormatTool(id: Ref<string>) {
  const { t } = useI18n()
  const editor = useEditorStore()
  const ai = useAiStore()
  const { credits } = useAiText()
  const ownKeys = useOwnKeys()

  onMounted(() => {
    if (ai.balance === null) ai.refreshCredits()
    if (ownKeys && !ai.keyLoaded) void ai.loadKey().catch(() => {})
  })
  watch(() => [editor.status, id.value] as const, ([st, sid]) => {
    if (st === 'ready') void ai.loadSuggestion(sid).catch(() => {})
  }, { immediate: true })

  const state = computed(() => (ai.formatting[id.value] ? 'working' : ai.suggestions[id.value] ? 'waiting' : 'idle'))
  const hint = computed(() => {
    if (ai.key?.usable) return t('ai.tools.formatOwnKey')
    const cost = credits(creditsForWords(editor.words, [...editor.body].length))
    return ai.balance === null ? cost : t('ai.tools.formatHint', { cost, balance: roundCredits(ai.balance) })
  })
  /** Feature 012: what a credit covers, for the tooltip on the cost line (none when the person's own key pays). */
  const rule = computed(() => (ai.key?.usable ? '' : t('ai.tools.creditRule', { words: AI_RULES.wordsPerCredit, step: AI_RULES.creditStep, stepWords: Math.round(AI_RULES.wordsPerCredit * AI_RULES.creditStep) })))
  return { state, hint, rule }
}
