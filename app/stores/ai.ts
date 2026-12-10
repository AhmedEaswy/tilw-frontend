import { defineStore } from 'pinia'
import { isPortError, type Credits, type FormatOptions, type FormatProgress, type FormatSuggestion, type SavedFormatStyle, type Script } from '~/services/types'

/**
 * Feature 005: AI writing tools state (data-model `useAiStore`). Server state only: no transcript or audio is
 * stored. Every charging answer carries the balance, so the balance shown follows each action without a reload
 * (research R8).
 */
export const useAiStore = defineStore('ai', () => {
  const credits = ref<Credits | null>(null)
  const balance = ref<number | null>(null)
  /** Waiting suggestion per script: null = none, missing = not asked yet. */
  const suggestions = ref<Record<string, FormatSuggestion | null>>({})
  /** A format request is running for this script (it survives closing the drawer; research R7). */
  const formatting = ref<Record<string, boolean>>({})
  /** The step a running format is on, with the steps it passed (kept while the drawer is closed). */
  const formatSteps = ref<Record<string, FormatProgress[]>>({})
  /** The person's saved custom styles; null until loaded. */
  const savedStyles = ref<SavedFormatStyle[] | null>(null)

  const api = () => useServices().ai
  const negative = computed(() => typeof balance.value === 'number' && balance.value < 0)

  function setBalance(n: number | null | undefined) {
    if (typeof n === 'number') balance.value = n
  }

  async function loadCredits() {
    const c = await api().credits()
    credits.value = c
    balance.value = c.balance
    return c
  }
  /** Background refresh after a settlement; errors are ignored (the next load shows them). */
  function refreshCredits() {
    void loadCredits().catch(() => {})
  }

  async function estimate(scriptId: string) {
    const e = await api().formatEstimate(scriptId)
    setBalance(e.balance)
    return e
  }

  async function loadSuggestion(scriptId: string) {
    const s = await api().suggestion(scriptId)
    suggestions.value = { ...suggestions.value, [scriptId]: s }
    if (s) setBalance(s.balance)
    return s
  }

  async function format(scriptId: string, opts: FormatOptions = {}) {
    formatting.value = { ...formatting.value, [scriptId]: true }
    formatSteps.value = { ...formatSteps.value, [scriptId]: [] }
    const onStep = (p: FormatProgress) => {
      formatSteps.value = { ...formatSteps.value, [scriptId]: [...(formatSteps.value[scriptId] ?? []), p] }
    }
    try {
      const s = await api().format(scriptId, opts, onStep)
      suggestions.value = { ...suggestions.value, [scriptId]: s }
      setBalance(s.balance)
      refreshCredits()
      return s
    } catch (e) {
      // A refused or failed call may have refunded credits.
      refreshCredits()
      throw e
    } finally {
      // The steps stay until the next run starts, so the list doesn't jump back while the drawer switches view.
      formatting.value = { ...formatting.value, [scriptId]: false }
    }
  }

  async function loadStyles() {
    savedStyles.value = await api().savedStyles()
    return savedStyles.value
  }
  async function saveStyle(input: { name: string; rule: string }) {
    const style = await api().saveStyle(input)
    savedStyles.value = [...(savedStyles.value ?? []), style]
    return style
  }
  async function deleteStyle(id: string) {
    try {
      await api().deleteStyle(id)
    } catch (e) {
      if (!isPortError(e, 'not_found')) throw e
    }
    savedStyles.value = (savedStyles.value ?? []).filter(s => s.id !== id)
  }

  function forget(scriptId: string) {
    suggestions.value = { ...suggestions.value, [scriptId]: null }
  }

  async function discard(scriptId: string) {
    try {
      await api().discard(scriptId)
    } catch (e) {
      if (!isPortError(e, 'not_found')) throw e
    }
    forget(scriptId)
  }

  /** Applies the waiting suggestion; rethrows `conflict` (the script changed) and `not_found` (gone). */
  async function apply(scriptId: string, revert: string[] = []): Promise<Script> {
    try {
      const s = await api().apply(scriptId, revert)
      forget(scriptId)
      return s
    } catch (e) {
      if (isPortError(e, 'not_found')) forget(scriptId)
      throw e
    }
  }

  function reset() {
    credits.value = null
    balance.value = null
    suggestions.value = {}
    formatting.value = {}
    formatSteps.value = {}
    savedStyles.value = null
  }

  return {
    credits, balance, suggestions, formatting, formatSteps, savedStyles, negative,
    loadStyles, saveStyle, deleteStyle,
    setBalance, loadCredits, refreshCredits,
    estimate, loadSuggestion, format, discard, apply, forget, reset,
  }
})
