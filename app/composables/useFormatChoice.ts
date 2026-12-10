/**
 * Feature 012: the reading tools the formatter may use and the style, remembered on this device. All tools start on;
 * a tool that is new since the last visit starts on too. The style sets how much (line length, how many pauses); the
 * tools set what may be used, so picking a style never changes the tools.
 */
import { FORMAT_STYLES, FORMAT_TOOLS, type FormatStyle, type FormatTool } from '~/services/types'

const KEY = 'tilw:format-choice:v1'

interface Saved {
  tools: FormatTool[]
  /** Every tool this device has seen, so a newer tool can start on. */
  known: FormatTool[]
  style: FormatStyle
  rule: string
  /** The saved style in use (its text is `rule`), or null for a built-in style or a new custom one. */
  savedId: string | null
  /** What else the formatter may change: spelling fixes, and rewording where a phrase is hard to say. Off by default. */
  fixSpelling: boolean
  allowRewording: boolean
  addDiacritics: boolean
}

function read(): Saved {
  const all = [...FORMAT_TOOLS]
  try {
    const raw = import.meta.client ? JSON.parse(localStorage.getItem(KEY) ?? 'null') : null
    if (!raw || typeof raw !== 'object') return { tools: all, known: all, style: 'natural', rule: '', savedId: null, fixSpelling: false, allowRewording: false, addDiacritics: false }
    const known = Array.isArray(raw.known) ? raw.known.filter((x: string) => FORMAT_TOOLS.includes(x as FormatTool)) : []
    const kept = Array.isArray(raw.tools) ? raw.tools.filter((x: string) => FORMAT_TOOLS.includes(x as FormatTool)) : all
    const fresh = all.filter(x => !known.includes(x))
    return {
      tools: all.filter(x => kept.includes(x) || fresh.includes(x)),
      known: all,
      style: FORMAT_STYLES.includes(raw.style) ? raw.style : 'natural',
      rule: typeof raw.rule === 'string' ? raw.rule.slice(0, 600) : '',
      savedId: raw.style === 'custom' && typeof raw.savedId === 'string' ? raw.savedId : null,
      fixSpelling: raw.fixSpelling === true,
      allowRewording: raw.allowRewording === true,
      addDiacritics: raw.addDiacritics === true,
    }
  } catch {
    return { tools: all, known: all, style: 'natural', rule: '', savedId: null, fixSpelling: false, allowRewording: false, addDiacritics: false }
  }
}

export function useFormatChoice() {
  const saved = read()
  const tools = ref<FormatTool[]>(saved.tools)
  const style = ref<FormatStyle>(saved.style)
  const rule = ref(saved.rule)
  const savedId = ref<string | null>(saved.savedId)
  const fixSpelling = ref(saved.fixSpelling)
  const allowRewording = ref(saved.allowRewording)
  const addDiacritics = ref(saved.addDiacritics)
  // Any other style leaves the saved one.
  watch(style, s => s !== 'custom' && (savedId.value = null))

  watch([tools, style, rule, savedId, fixSpelling, allowRewording, addDiacritics], () => {
    if (!import.meta.client) return
    try {
      localStorage.setItem(KEY, JSON.stringify({ tools: tools.value, known: [...FORMAT_TOOLS], style: style.value, rule: rule.value, savedId: savedId.value, fixSpelling: fixSpelling.value, allowRewording: allowRewording.value, addDiacritics: addDiacritics.value }))
    } catch {
      // Private mode or a full store: the choice just isn't remembered.
    }
  }, { deep: true })

  const isOn = (tool: FormatTool) => tools.value.includes(tool)
  function toggle(tool: FormatTool) {
    tools.value = isOn(tool) ? tools.value.filter(x => x !== tool) : FORMAT_TOOLS.filter(x => x === tool || tools.value.includes(x))
  }
  const allOn = computed(() => tools.value.length === FORMAT_TOOLS.length)
  function setAll(on: boolean) {
    tools.value = on ? [...FORMAT_TOOLS] : []
  }

  /** The custom rule as the service measures it: NFC, whitespace collapsed. */
  const cleanRule = computed(() => rule.value.normalize('NFC').replace(/\s+/g, ' ').trim())
  const ruleLength = computed(() => [...cleanRule.value].length)
  const ruleOk = computed(() => style.value !== 'custom' || (ruleLength.value >= 8 && ruleLength.value <= 300))

  /** Use a saved style: its text becomes the custom rule. */
  function useSaved(s: { id: string; rule: string }) {
    style.value = 'custom'
    rule.value = s.rule
    savedId.value = s.id
  }
  /** Write a new custom style (leaves any saved one). */
  function newCustom() {
    if (savedId.value) rule.value = ''
    savedId.value = null
    style.value = 'custom'
  }

  return { tools, style, rule, savedId, fixSpelling, allowRewording, addDiacritics, useSaved, newCustom, isOn, toggle, allOn, setAll, cleanRule, ruleLength, ruleOk }
}
