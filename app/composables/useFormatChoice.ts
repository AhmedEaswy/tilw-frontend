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
}

function read(): Saved {
  const all = [...FORMAT_TOOLS]
  try {
    const raw = import.meta.client ? JSON.parse(localStorage.getItem(KEY) ?? 'null') : null
    if (!raw || typeof raw !== 'object') return { tools: all, known: all, style: 'natural', rule: '' }
    const known = Array.isArray(raw.known) ? raw.known.filter((x: string) => FORMAT_TOOLS.includes(x as FormatTool)) : []
    const kept = Array.isArray(raw.tools) ? raw.tools.filter((x: string) => FORMAT_TOOLS.includes(x as FormatTool)) : all
    const fresh = all.filter(x => !known.includes(x))
    return {
      tools: all.filter(x => kept.includes(x) || fresh.includes(x)),
      known: all,
      style: FORMAT_STYLES.includes(raw.style) ? raw.style : 'natural',
      rule: typeof raw.rule === 'string' ? raw.rule.slice(0, 600) : '',
    }
  } catch {
    return { tools: all, known: all, style: 'natural', rule: '' }
  }
}

export function useFormatChoice() {
  const saved = read()
  const tools = ref<FormatTool[]>(saved.tools)
  const style = ref<FormatStyle>(saved.style)
  const rule = ref(saved.rule)

  watch([tools, style, rule], () => {
    if (!import.meta.client) return
    try {
      localStorage.setItem(KEY, JSON.stringify({ tools: tools.value, known: [...FORMAT_TOOLS], style: style.value, rule: rule.value }))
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

  return { tools, style, rule, isOn, toggle, allOn, setAll, cleanRule, ruleLength, ruleOk }
}
