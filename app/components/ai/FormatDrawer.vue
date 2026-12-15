<script setup lang="ts">
/**
 * Format for reading, as a conversation with the formatter (design canvas A). Two panes side by side, resizable by a
 * divider (each keeps at least a quarter): the formatter's thread with the styles, what it may change, the note and
 * the format button; and the text, showing the result, the original or both, with every try a menu away.
 *
 * The cost is never shown before a run, only the credits it used with its result. Formatting streams its steps
 * (FormatSteps); the request keeps going in the store if the panel closes, and the waiting suggestion opens again
 * later. Apply is a versioned save: pending edits are saved first, and a newer copy elsewhere answers `conflict`.
 *
 * Word changes (spelling fixes, rewording) happen only when the person allows them before the run. Each one is
 * underlined in the result; pressing it, or its row in the changes list, undoes it before applying.
 */
import { FORMAT_STYLES, FORMAT_TOOLS, MAX_SAVED_STYLES, isPortError, type FormatEdit, type FormatEstimate, type FormatStyle, type FormatSuggestion, type FormatTool, type SavedFormatStyle, type ScriptVersion, type ScriptVersionSummary } from '~/services/types'
import type { AiErrorKind } from '~/services/ai/errors'
import { revertEdits, type UndoneEdit } from '~/utils/formatEdits'

const props = defineProps<{ scriptId: string; direction: 'rtl' | 'ltr' }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const ai = useAiStore()
const editor = useEditorStore()
const plan = usePlanStore()
const upgrade = useUpgrade()
const { show } = useToast()
const { credits, errorCopy, dateTime, renewDate } = useAiText()
const panel = ref<HTMLElement>()

type View = 'loading' | 'cost' | 'working' | 'preview' | 'error'
const view = ref<View>('loading')
const estimate = ref<FormatEstimate | null>(null)
const error = ref<{ kind: AiErrorKind; title: string; text: string } | null>(null)
const busy = ref(false)
const live = ref('')

const suggestion = computed<FormatSuggestion | null>(() => ai.suggestions[props.scriptId] ?? null)
const working = computed(() => !!ai.formatting[props.scriptId])

// ---------- the choice: style, tools, what may change, note ----------
const choice = useFormatChoice()
const ruleError = ref('')
const ruleId = useId()
const builtIn = FORMAT_STYLES.filter(s => s !== 'custom')
const toolName = (tool: FormatTool) => t(`ai.format.tools.${tool}`)
const styleName = (style: FormatStyle) => t(`ai.format.styles.${style}.name`)
const savedList = computed(() => ai.savedStyles ?? [])
const savedName = (id: string | null | undefined) => savedList.value.find(s => s.id === id)?.name

/** The style chip that is on: a built-in style, a saved one, or a new custom style. */
const isOnStyle = (s: FormatStyle) => choice.style.value === s
const isOnSaved = (id: string) => choice.style.value === 'custom' && choice.savedId.value === id
const writingCustom = computed(() => choice.style.value === 'custom' && !choice.savedId.value)

// Saved styles: kept on the account, used again with one tap; "+ Add style" writes a new one.
const styleNameText = ref('')
const saveError = ref('')
const savingStyle = ref(false)
const styleNameId = useId()
const MAX_NAME = 40
async function saveStyle() {
  if (savingStyle.value) return
  saveError.value = ''
  const name = styleNameText.value.normalize('NFC').replace(/\s+/g, ' ').trim()
  if (!name) return void (saveError.value = t('ai.format.saved.nameMissing'))
  if (!choice.ruleOk.value || !choice.cleanRule.value) return void (saveError.value = t('ai.format.rule.length'))
  savingStyle.value = true
  try {
    const st = await ai.saveStyle({ name, rule: choice.cleanRule.value })
    choice.useSaved(st)
    styleNameText.value = ''
    show(t('ai.format.saved.done', { name: st.name }))
  } catch (e) {
    const f = isPortError(e, 'validation') ? e.fields : undefined
    const nameKey = f?.name === 'too_long' || f?.name === 'too_short' ? f.name : 'other'
    if (f?.styles) saveError.value = t('ai.format.saved.tooMany', { n: MAX_SAVED_STYLES })
    else if (f?.name) saveError.value = t(`ai.format.saved.name_${nameKey}`, { n: MAX_NAME })
    else if (f?.rule) saveError.value = t(`ai.format.rule.${f.rule}`)
    else saveError.value = errorCopy(e).title
  } finally {
    savingStyle.value = false
  }
}
/** Deleting a saved style asks first: it goes from every device. */
const deleting = ref<SavedFormatStyle | null>(null)
const deletingOpen = ref(false)
const deletingBusy = ref(false)
function askDelete(st: SavedFormatStyle) {
  deleting.value = st
  deletingOpen.value = true
}
watch(deletingOpen, o => !o && (deleting.value = null))
async function removeStyle() {
  const st = deleting.value
  if (!st || deletingBusy.value) return
  deletingBusy.value = true
  try {
    await ai.deleteStyle(st.id)
    if (choice.savedId.value === st.id) choice.savedId.value = null
    deletingOpen.value = false
    show(t('ai.format.saved.deleted', { name: st.name }))
  } catch (e) {
    show(errorCopy(e).title)
  } finally {
    deletingBusy.value = false
  }
}

// What the formatter may change. Line breaks and marks are always on; the word changes are the person's call.
const changeChips = computed(() => [
  { key: 'spelling', label: t('ai.format.changes.spelling'), on: choice.fixSpelling.value, toggle: () => (choice.fixSpelling.value = !choice.fixSpelling.value) },
  { key: 'reword', label: t('ai.format.changes.reword'), on: choice.allowRewording.value, toggle: () => (choice.allowRewording.value = !choice.allowRewording.value) },
  { key: 'diacritics', label: t('ai.format.changes.diacritics'), on: choice.addDiacritics.value, toggle: () => (choice.addDiacritics.value = !choice.addDiacritics.value) },
])

/**
 * The change chips are a strip you drag sideways with the mouse (touch scrolls it natively). A drag past a few pixels
 * is a scroll, so the chip under the pointer doesn't toggle.
 */
const strip = ref<HTMLElement>()
let drag: { id: number; x: number; left: number; moved: boolean } | null = null
const stripDragged = ref(false)
function onStripDown(e: PointerEvent) {
  const el = strip.value
  if (!el || e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth <= el.clientWidth) return
  drag = { id: e.pointerId, x: e.clientX, left: el.scrollLeft, moved: false }
}
function onStripMove(e: PointerEvent) {
  const el = strip.value
  if (!el || !drag || e.pointerId !== drag.id) return
  const dx = e.clientX - drag.x
  if (!drag.moved && Math.abs(dx) < 5) return
  if (!drag.moved) {
    drag.moved = true
    stripDragged.value = true
    el.setPointerCapture(e.pointerId)
  }
  el.scrollLeft = drag.left - dx
}
function onStripUp(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  if (drag.moved) strip.value?.releasePointerCapture(e.pointerId)
  const moved = drag.moved
  drag = null
  // The click that follows a drag is swallowed (onStripClick), then the flag goes.
  if (moved) setTimeout(() => (stripDragged.value = false))
}
// The fade at the strip's end shows only while more chips wait past it: not when they all fit, nor once the end is reached.
const stripMore = ref(false)
function updateStripMore() {
  const el = strip.value
  if (!el) return
  const room = el.scrollWidth - el.clientWidth
  // scrollLeft counts from the start edge, negative in right-to-left.
  stripMore.value = room > 1 && Math.abs(el.scrollLeft) < room - 1
}
useResizeObserver(strip, updateStripMore)
onMounted(() => void nextTick(updateStripMore))
function onStripClick(e: MouseEvent) {
  if (!stripDragged.value) return
  e.preventDefault()
  e.stopPropagation()
}

// The tools menu (pauses, emphasis…), opened from the composer.
const toolsOpen = ref(false)
const toolsLabel = computed(() => t('ai.format.toolsButton', { n: choice.tools.value.length, total: FORMAT_TOOLS.length }))

// A note to the formatter, with any style. Kept for this panel only.
const note = ref('')
const noteError = ref('')
const noteId = useId()
const cleanNote = computed(() => note.value.normalize('NFC').replace(/\s+/g, ' ').trim())
const noteLength = computed(() => [...cleanNote.value].length)

// ---------- tries (from history) ----------
const tries = ref<ScriptVersionSummary[]>([])
const viewing = ref<ScriptVersion | null>(null)
const opening = ref('')
const triesOpen = ref(false)
async function loadTries() {
  try {
    const all = await useServices().scripts.listVersions(props.scriptId)
    tries.value = all.filter(v => v.reason === 'format_try')
  } catch {
    tries.value = []
  }
}
const earlier = computed(() => tries.value.filter(v => v.id !== suggestion.value?.versionId))
const tryCount = computed(() => earlier.value.length + (suggestion.value ? 1 : 0))
async function openTry(v: ScriptVersionSummary) {
  triesOpen.value = false
  if (opening.value) return
  opening.value = v.id
  try {
    viewing.value = await useServices().scripts.getVersion(props.scriptId, v.id)
    mode.value = 'formatted'
    view.value = 'preview'
    mobilePane.value = 'text'
  } catch (e) {
    fail(e)
  } finally {
    opening.value = ''
  }
}
/** Back to the waiting suggestion, or to the empty text pane. */
function closeTry() {
  triesOpen.value = false
  viewing.value = null
  if (!suggestion.value) void loadCost()
}
function showOriginalFromMenu() {
  triesOpen.value = false
  mode.value = 'original'
}
const tryLine = (v: { style?: FormatStyle | null; tools?: FormatTool[] | null }) => t('ai.format.tryLine', { style: styleName(v.style ?? 'natural'), n: (v.tools ?? FORMAT_TOOLS).length })

// ---------- the text pane ----------
type Mode = 'formatted' | 'original' | 'both'
const mode = ref<Mode>('formatted')
/** Word changes undone before applying (the current suggestion only). */
const reverted = ref<Set<string>>(new Set())
watch(() => suggestion.value?.id, () => (reverted.value = new Set()))
const base = computed(() => (viewing.value
  ? { body: viewing.value.body, marks: viewing.value.marks, edits: viewing.value.edits ?? [], style: viewing.value.style, tools: viewing.value.tools }
  : suggestion.value
    ? { body: suggestion.value.body, marks: suggestion.value.marks, edits: suggestion.value.edits ?? [], style: suggestion.value.style, tools: suggestion.value.tools }
    : null))
/** What the result shows: the suggestion with the undone changes put back. */
const shown = computed(() => {
  const b = base.value
  if (!b) return null
  if (viewing.value || !reverted.value.size) return { ...b, undone: [] as UndoneEdit[] }
  return { ...b, ...revertEdits(b.body, b.marks, b.edits, reverted.value) }
})
const allEdits = computed<FormatEdit[]>(() => base.value?.edits ?? [])
const changesOpen = ref(false)
function toggleEdit(id: string) {
  if (viewing.value) return
  const next = new Set(reverted.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  reverted.value = next
}
function undoAll() {
  reverted.value = new Set(allEdits.value.map(e => e.id))
}
const editWord = (e: FormatEdit) => base.value ? base.value.body.slice(e.start, e.end) : ''
const metaLine = computed(() => {
  const s = shown.value
  if (!s) return ''
  const tools = s.tools ?? [...FORMAT_TOOLS]
  const toolsText = tools.length === FORMAT_TOOLS.length ? t('ai.format.allTools') : tools.length ? tools.map(toolName).join(t('ai.format.listSep')) : t('ai.format.noTools')
  return `${viewing.value ? `${t('ai.format.earlierTry')} · ` : ''}${styleName(s.style ?? 'natural')} · ${toolsText}`
})

/** The cost and balance with the result. A failure here only leaves them out: the result still works. */
async function refreshEstimate() {
  estimate.value = await ai.estimate(props.scriptId).catch(() => estimate.value)
}
async function loadCost() {
  view.value = 'loading'
  error.value = null
  try {
    estimate.value = await ai.estimate(props.scriptId)
    view.value = 'cost'
  } catch (e) {
    fail(e)
  }
}

onMounted(async () => {
  nextTick(() => panel.value?.focus())
  void loadTries()
  if (ai.savedStyles === null) {
    // A saved style that was deleted elsewhere leaves its text as a new custom style.
    void ai.loadStyles().then((list) => {
      if (choice.savedId.value && !list.some(s => s.id === choice.savedId.value)) choice.savedId.value = null
    }).catch(() => {})
  }
  if (working.value) {
    view.value = 'working'
    seedRuns()
    void refreshEstimate()
    return
  }
  if (suggestion.value) {
    view.value = 'preview'
    seedRuns()
    void refreshEstimate()
    return
  }
  if (!(props.scriptId in ai.suggestions)) {
    const s = await ai.loadSuggestion(props.scriptId).catch(() => null)
    if (s) {
      view.value = 'preview'
      seedRuns()
      void refreshEstimate()
      return
    }
  }
  await loadCost()
})
// A request started before the panel opened finishes while it is open.
watch(working, (w) => {
  if (!w && view.value === 'working' && suggestion.value) {
    const r = localRuns.value.at(-1)
    if (r?.state === 'working') finishRun(r)
    void loadTries()
    view.value = 'preview'
    live.value = t('ai.format.ready')
  }
})
onKeyStroke('Escape', () => {
  // The delete dialog handles its own Escape.
  if (deletingOpen.value) return
  if (triesOpen.value || toolsOpen.value || changesOpen.value) {
    triesOpen.value = toolsOpen.value = changesOpen.value = false
    return
  }
  emit('close')
})

function fail(e: unknown) {
  const copy = errorCopy(e)
  error.value = copy
  view.value = 'error'
  live.value = copy.title
}

const words = computed(() => estimate.value?.words ?? editor.words)
const empty = computed(() => !editor.body.trim())
const shortCopy = computed(() => {
  const e = estimate.value
  if (!e || e.enough) return null
  // Plan 1: the estimate is hidden, so the message names the balance only.
  return { title: t('ai.errors.credits.title'), text: t('ai.errors.credits.textEmpty', { balance: credits(e.balance), date: renewDate.value }) }
})
const canFormat = computed(() => !!estimate.value?.enough && !empty.value && !editor.readOnly && !busy.value)

/**
 * Pending edits are saved first. Anything short of a clean save stops here: Apply would drop the unsaved edits, and
 * Format would charge for the older saved text.
 */
async function savedFirst(): Promise<boolean> {
  if (editor.dirty || editor.saveState !== 'saved') await editor.save()
  if (editor.saveState === 'conflict') {
    emit('close') // the release-1 conflict screen takes over
    return false
  }
  if (editor.dirty || editor.saveState !== 'saved') {
    const copy = { kind: 'save_failed' as const, title: t('ai.format.saveFailed.title'), text: t('ai.format.saveFailed.text') }
    error.value = copy
    view.value = 'error'
    live.value = copy.title
    return false
  }
  return true
}
function back() {
  error.value = null
  if (suggestion.value) view.value = 'preview'
  else void loadCost()
}

/**
 * The conversation: each format request as the person's message, followed by the formatter's answer. It is rebuilt
 * from the script's format tries, which keep their request, so it is saved with them and trimmed with them (the
 * newest 20, and the plan's history days). A request still running, or one that failed, lives here until the panel
 * closes.
 */
interface Run { id: string; style: string; rule?: string; tools: number; spelling: boolean; reword: boolean; diacritics: boolean; note: string; state: 'working' | 'done' | 'failed'; versionId?: string | null; tryText?: string; summary?: string }
const localRuns = ref<Run[]>([])
let runSeq = 0
const savedRuns = computed<Run[]>(() => [...tries.value].reverse().map((v) => {
  const n = v.editCount ?? 0
  return {
    id: `v-${v.id}`,
    style: v.style === 'custom' ? (v.request?.styleName ?? styleName('custom')) : styleName(v.style ?? 'natural'),
    tools: (v.tools ?? FORMAT_TOOLS).length,
    spelling: !!v.request?.fixSpelling,
    reword: !!v.request?.allowRewording,
    diacritics: !!v.request?.addDiacritics,
    note: v.request?.note ?? '',
    state: 'done',
    versionId: v.id,
    tryText: tryLine(v),
    summary: n ? t('ai.format.agent.changed', { n }) : t('ai.format.agent.kept'),
  }
}))
/** Saved requests first; then this panel's, until their try shows in the saved list. */
const runs = computed<Run[]>(() => {
  const saved = new Set(tries.value.map(v => v.id))
  return [...savedRuns.value, ...localRuns.value.filter(r => !r.versionId || !saved.has(r.versionId))]
})
const thread = ref<HTMLElement>()
function scrollThread() {
  void nextTick(() => thread.value?.scrollTo({ top: thread.value.scrollHeight, behavior: 'smooth' }))
}
watch(() => runs.value.length, scrollThread)
const styleLabel = (style: FormatStyle, savedId: string | null) => (style === 'custom' ? (savedName(savedId) ?? styleName('custom')) : styleName(style))
function runFromChoice(): Run {
  return { id: `l-${++runSeq}`, style: styleLabel(choice.style.value, choice.savedId.value), tools: choice.tools.value.length, spelling: choice.fixSpelling.value, reword: choice.allowRewording.value, diacritics: choice.addDiacritics.value, note: cleanNote.value, state: 'working' }
}
/** The finished run's card: the try it made and how many words changed. */
function finishRun(run: Run) {
  const s = suggestion.value
  run.state = 'done'
  run.versionId = s?.versionId ?? null
  run.tryText = s ? tryLine(s) : ''
  const n = s?.edits?.length ?? 0
  run.summary = n ? t('ai.format.agent.changed', { n }) : t('ai.format.agent.kept')
}
/** A request started before the panel opened is still running: show it until its try is saved. */
function seedRuns() {
  if (working.value && !localRuns.value.length) localRuns.value.push(runFromChoice())
}
/** A custom style's run shows the saved style's name once the saved styles have loaded. */
const runStyle = (r: Run) => (r.rule ? savedList.value.find(x => x.rule === r.rule)?.name ?? r.style : r.style)
const runToolsText = (n: number) => (n === FORMAT_TOOLS.length ? t('ai.format.allTools') : n ? t('ai.format.agent.toolsN', { n }) : t('ai.format.noTools'))
/** Whether the result shows this run's try. */
const runShown = (r: Run) => !!r.versionId && (viewing.value ? viewing.value.id === r.versionId : suggestion.value?.versionId === r.versionId)
function openRun(r: Run) {
  if (!r.versionId) return
  if (r.versionId === suggestion.value?.versionId) closeTry()
  else void openTry({ id: r.versionId } as ScriptVersionSummary)
}

async function format() {
  if (busy.value) return
  let run: Run | null = null
  let sentNote = ''
  ruleError.value = ''
  if (!choice.ruleOk.value) {
    ruleError.value = t('ai.format.rule.length')
    return
  }
  noteError.value = ''
  if (noteLength.value === 1 || noteLength.value > 300) {
    noteError.value = t('ai.format.promptNote.length')
    return
  }
  busy.value = true
  error.value = null
  try {
    // The suggestion is made from the saved text.
    if (!(await savedFirst())) return
    run = runFromChoice()
    localRuns.value.push(run)
    scrollThread()
    // The note goes with this request, as a sent message: the box is empty for the next one.
    sentNote = note.value
    const sending = cleanNote.value
    note.value = ''
    view.value = 'working'
    mobilePane.value = 'text'
    live.value = t('ai.format.working')
    const rule = choice.cleanRule.value
    await ai.format(props.scriptId, {
      tools: [...choice.tools.value],
      style: choice.style.value,
      ...(choice.style.value === 'custom' ? { customRule: rule } : {}),
      ...(sending ? { note: sending } : {}),
      ...(choice.fixSpelling.value ? { fixSpelling: true } : {}),
      ...(choice.allowRewording.value ? { allowRewording: true } : {}),
      ...(choice.addDiacritics.value ? { addDiacritics: true } : {}),
    })
    mode.value = 'formatted'
    void refreshEstimate()
    viewing.value = null
    view.value = 'preview'
    finishRun(localRuns.value.find(r => r.id === run?.id) ?? run!)
    scrollThread()
    live.value = t('ai.format.ready')
    void loadTries()
  } catch (e) {
    // A refused style or note was never sent: the message goes, and the note comes back to be fixed.
    const refused = isPortError(e, 'validation') && !!(e.fields?.customRule || e.fields?.note)
    if (run) {
      if (refused) {
        localRuns.value = localRuns.value.filter(r => r.id !== run!.id)
        if (!note.value) note.value = sentNote
      } else {
        const r = localRuns.value.find(x => x.id === run!.id)
        if (r) r.state = 'failed'
      }
    }
    // A refused custom style or note costs nothing: say why next to the field.
    if (isPortError(e, 'validation') && e.fields?.customRule) {
      ruleError.value = t(`ai.format.rule.${e.fields.customRule}`)
      view.value = suggestion.value ? 'preview' : 'cost'
      mobilePane.value = 'agent'
      live.value = ruleError.value
      return
    }
    if (isPortError(e, 'validation') && e.fields?.note) {
      noteError.value = e.fields.note === 'too_short' || e.fields.note === 'too_long' ? t('ai.format.promptNote.length') : t(`ai.format.rule.${e.fields.note}`)
      view.value = suggestion.value ? 'preview' : 'cost'
      mobilePane.value = 'agent'
      live.value = noteError.value
      return
    }
    fail(e)
  } finally {
    busy.value = false
  }
}

async function apply() {
  if (busy.value) return
  busy.value = true
  try {
    if (!(await savedFirst())) return
    if (viewing.value) {
      // An earlier try: applied from history, no new charge.
      const s = await editor.applyTry(viewing.value.id)
      if (!s) return void emit('close') // the conflict screen takes over
    } else {
      const s = await ai.apply(props.scriptId, [...reverted.value])
      editor.adoptRestored(s)
    }
    show(t('ai.format.applied'), 'success', 6000)
    emit('close')
  } catch (e) {
    if (isPortError(e, 'conflict') && e.fields?.reason === 'earlier_text') {
      error.value = { kind: 'conflict', title: t('ai.format.earlierText.title'), text: t('ai.format.earlierText.text') }
      view.value = 'error'
      live.value = error.value.title
      return
    }
    fail(e)
  } finally {
    busy.value = false
  }
}

async function discard() {
  if (busy.value) return
  busy.value = true
  try {
    await ai.discard(props.scriptId)
    show(t('ai.format.discarded'))
    emit('close')
  } catch (e) {
    fail(e)
  } finally {
    busy.value = false
  }
}

const errorTone = computed(() => (['credits', 'negative', 'conflict', 'gone', 'rate_limited', 'read_only', 'words_limit', 'save_failed'].includes(error.value?.kind ?? '') ? 'warning' : 'error'))
const spentLine = computed(() => {
  const s = suggestion.value
  if (!s || viewing.value) return ''
  return t('ai.format.spent', { cost: credits(s.credits), balance: ai.balance ?? s.balance })
})
const ruleMissing = computed(() => writingCustom.value && !choice.cleanRule.value)
const goText = computed(() => (ruleMissing.value ? t('ai.format.writeRule') : shown.value ? t('ai.format.goAgain') : t('ai.format.goPlain')))
// Formatting again with the same choice is allowed: each run can come out differently.
const goDisabled = computed(() => !canFormat.value || ruleMissing.value || view.value === 'working')

// ---------- the divider: drag (or arrow keys) to share the width; each side keeps at least 25% ----------
const MIN = 25
const MAX = 75
const PCT_KEY = 'tilw:format-split:v1'
const chatPct = ref(Number((import.meta.client && localStorage.getItem(PCT_KEY)) || 34) || 34)
const clampPct = (v: number) => Math.min(MAX, Math.max(MIN, v))
const body = ref<HTMLElement>()
const resizing = ref(false)
function onDividerDown(e: PointerEvent) {
  const el = body.value
  if (!el || e.button !== 0) return
  e.preventDefault()
  resizing.value = true
  const rtl = getComputedStyle(el).direction === 'rtl'
  const move = (ev: PointerEvent) => {
    const r = el.getBoundingClientRect()
    const x = rtl ? r.right - ev.clientX : ev.clientX - r.left
    chatPct.value = clampPct((x / r.width) * 100)
  }
  const up = () => {
    resizing.value = false
    window.removeEventListener('pointermove', move)
    window.removeEventListener('pointerup', up)
    try {
      localStorage.setItem(PCT_KEY, String(Math.round(chatPct.value)))
    } catch { /* not remembered */ }
  }
  window.addEventListener('pointermove', move)
  window.addEventListener('pointerup', up)
}
function onDividerKey(e: KeyboardEvent) {
  if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
  e.preventDefault()
  // Right to left: the chat is on the right, so moving the divider left widens it.
  const grow = props.direction === 'rtl' ? e.key === 'ArrowLeft' : e.key === 'ArrowRight'
  chatPct.value = clampPct(chatPct.value + (grow ? 2 : -2))
}

// ---------- phone: one pane at a time ----------
const mobilePane = ref<'agent' | 'text'>('agent')
watch(view, (v) => {
  if (v === 'preview' || v === 'working') mobilePane.value = 'text'
})
</script>

<template>
  <section
    ref="panel"
    class="fa"
    :class="[`is-${view}`, `is-pane-${mobilePane}`, { 'is-resizing': resizing }]"
    role="dialog"
    aria-modal="true"
    :aria-label="t('ai.format.title')"
    tabindex="-1"
    data-testid="format-drawer"
  >
    <header class="fa__head">
      <button type="button" class="fa__back" :aria-label="`${t('ai.format.editor')} · ${t('ai.common.close')}`" @click="emit('close')">
        <span class="fa__chev" aria-hidden="true" />{{ t('ai.format.editor') }}
      </button>
      <div class="fa__title">
        <b dir="auto">{{ editor.title }}</b>
        <small data-testid="format-cost">{{ t('ai.format.scriptMeta', { words }) }}</small>
      </div>
      <span v-if="estimate" class="fa__bal" data-testid="format-balance">{{ t('ai.format.balanceNow', { n: estimate.balance }) }}</span>
      <button type="button" class="fa__round" :aria-label="t('ai.common.close')" @click="emit('close')"><UiGlyph name="close" :size="16" /></button>
    </header>
    <p class="visually-hidden" aria-live="polite">{{ live }}</p>

    <!-- phone: switch between the formatter and the text -->
    <div class="fa__panes" role="group" :aria-label="t('ai.format.title')">
      <button type="button" :aria-pressed="mobilePane === 'agent'" @click="mobilePane = 'agent'">{{ t('ai.format.agent.name') }}</button>
      <button type="button" :aria-pressed="mobilePane === 'text'" @click="mobilePane = 'text'">{{ t('ai.format.mobileText') }}</button>
    </div>

    <div ref="body" class="fa__body" :style="{ '--fa-chat': String(chatPct / 100) }">
      <!-- the formatter -->
      <section class="fa__agent" :aria-label="t('ai.format.agent.name')">
        <div class="fa__agent-head">
          <span class="fa__avatar"><AiMark :size="22" :animate="view === 'working'" /></span>
          <div>
            <b>{{ t('ai.format.agent.name') }}</b>
            <small>{{ t('ai.format.agent.sub') }}</small>
          </div>
        </div>

        <div ref="thread" class="fa__thread" data-testid="format-thread">
          <p class="fa__say"><AiMark :size="16" />{{ t('ai.format.agent.hello') }}</p>

          <!-- each request as the person's message, then the formatter's answer -->
          <template v-for="r in runs" :key="r.id">
            <div class="fa__me" dir="auto" data-testid="format-ask">
              <b>{{ runStyle(r) }}</b>
              <span class="fa__me-meta">{{ runToolsText(r.tools) }}<template v-if="r.spelling"> · {{ t('ai.format.changes.spelling') }}</template><template v-if="r.reword"> · {{ t('ai.format.agent.rewordShort') }}</template><template v-if="r.diacritics"> · {{ t('ai.format.changes.diacritics') }}</template></span>
              <span v-if="r.note" class="fa__me-note">«{{ r.note }}»</span>
            </div>
            <p v-if="r.state === 'working'" class="fa__say fa__say--quiet"><AiMark :size="16" animate />{{ t('ai.format.agent.working') }}</p>
            <button v-else-if="r.state === 'done' && r.versionId" type="button" class="fa__try" :class="{ 'is-shown': runShown(r) }" @click="openRun(r)">
              <span><b>{{ r.tryText }}</b><small>{{ r.summary }}</small></span>
              <em>{{ runShown(r) ? t('ai.format.agent.shown') : t('ai.format.agent.view') }}</em>
            </button>
            <p v-else-if="r.state === 'failed'" class="fa__say fa__say--quiet"><AiMark :size="16" />{{ t('ai.format.agent.failed') }}</p>
          </template>

          <AiMessage v-if="view === 'error' && error" :title="error.title" :text="error.text" :tone="errorTone" data-testid="format-error">
            <template #actions>
              <template v-if="error.kind === 'conflict'">
                <UiButton size="sm" :loading="busy" @click="loadCost()">{{ t('ai.format.formatAgain') }}</UiButton>
                <UiButton size="sm" tone="secondary" @click="discard">{{ t('ai.format.discard') }}</UiButton>
              </template>
              <template v-else-if="error.kind === 'credits' || error.kind === 'negative'">
                <UiButton v-if="!plan.isPro && upgrade.available.value" size="sm" @click="upgrade.open()">{{ t('ai.common.upgrade') }}</UiButton>
                <UiButton size="sm" tone="secondary" to="/app/settings/ai">{{ t('ai.common.creditsLink') }}</UiButton>
              </template>
              <template v-else-if="error.kind === 'words_limit'">
                <UiButton v-if="!plan.isPro && upgrade.available.value" size="sm" @click="upgrade.open()">{{ t('ai.common.upgrade') }}</UiButton>
              </template>
              <template v-else-if="error.kind === 'save_failed'">
                <UiButton size="sm" tone="secondary" @click="back">{{ t('library.back') }}</UiButton>
              </template>
              <template v-else-if="error.kind !== 'read_only'">
                <UiButton size="sm" tone="secondary" @click="loadCost()">{{ t('ai.common.retry') }}</UiButton>
              </template>
            </template>
          </AiMessage>

          <AiMessage v-if="view === 'cost' && editor.readOnly" :title="t('ai.errors.read_only.title')" :text="t('ai.format.readOnly')" />
          <AiMessage v-else-if="view === 'cost' && shortCopy" :title="shortCopy.title" :text="shortCopy.text" data-testid="format-short">
            <template #actions>
              <UiButton v-if="!plan.isPro && upgrade.available.value" size="sm" @click="upgrade.open()">{{ t('ai.common.upgrade') }}</UiButton>
              <UiButton size="sm" tone="secondary" to="/app/settings/ai">{{ t('ai.common.creditsLink') }}</UiButton>
            </template>
          </AiMessage>

          <!-- the styles: Tilw's, the person's saved ones, and a new one -->
          <p v-if="suggestion || viewing" class="fa__say"><AiMark :size="16" />{{ t('ai.format.agent.again') }}</p>
          <div class="fa__chips" role="radiogroup" :aria-label="t('ai.format.styleTitle')">
            <button v-for="s in builtIn" :key="s" type="button" role="radio" class="fa__chip" :aria-checked="isOnStyle(s)" :title="t(`ai.format.styles.${s}.hint`)" :data-testid="`format-style-${s}`" @click="choice.style.value = s">{{ styleName(s) }}</button>
            <span v-for="st in savedList" :key="st.id" class="fa__saved">
              <button type="button" role="radio" class="fa__chip" :aria-checked="isOnSaved(st.id)" :title="st.rule" data-testid="format-saved-style" @click="choice.useSaved(st)">{{ st.name }}</button>
              <button type="button" class="fa__chip-x" :aria-label="t('ai.format.saved.delete', { name: st.name })" data-testid="format-saved-delete" @click="askDelete(st)"><UiGlyph name="close" :size="10" /></button>
            </span>
            <button type="button" role="radio" class="fa__chip fa__chip--add" :aria-checked="writingCustom" data-testid="format-style-custom" @click="choice.newCustom()">{{ t('ai.format.agent.addStyle') }}</button>
          </div>
          <div v-if="writingCustom" class="fa__custom">
            <label :for="ruleId">{{ t('ai.format.rule.label') }}</label>
            <textarea :id="ruleId" v-model="choice.rule.value" rows="3" dir="auto" maxlength="600" :placeholder="t('ai.format.rule.placeholder')" :aria-invalid="!!ruleError || undefined" data-testid="format-rule" />
            <span class="fa__count">{{ t('ai.format.rule.count', { n: choice.ruleLength.value }) }}</span>
            <p v-if="ruleError" class="fa__err" role="alert">{{ ruleError }}</p>
            <div class="fa__save-row">
              <label :for="styleNameId" class="visually-hidden">{{ t('ai.format.saved.nameLabel') }}</label>
              <input :id="styleNameId" v-model="styleNameText" type="text" dir="auto" maxlength="80" :placeholder="t('ai.format.saved.namePlaceholder')" data-testid="format-style-name" @keydown.enter.prevent="saveStyle">
              <button type="button" class="fa__text-btn" :disabled="savingStyle || !choice.cleanRule.value" data-testid="format-style-save" @click="saveStyle">{{ t('ai.format.saved.save') }}</button>
            </div>
            <p v-if="saveError" class="fa__err" role="alert">{{ saveError }}</p>
          </div>
        </div>

        <!-- the composer: what may change, the note, the tools, and go -->
        <div class="fa__composer">
          <div class="fa__changes">
            <span id="fa-changes" class="fa__changes-label">{{ t('ai.format.changes.label') }}</span>
            <div
              ref="strip"
              class="fa__strip"
              :class="{ 'is-dragging': stripDragged, 'has-more': stripMore }"
              role="group"
              aria-labelledby="fa-changes"
              @scroll.passive="updateStripMore"
              @pointerdown="onStripDown"
              @pointermove="onStripMove"
              @pointerup="onStripUp"
              @pointercancel="onStripUp"
              @click.capture="onStripClick"
            >
              <span class="fa__chip is-locked" :title="t('ai.format.changes.linesAlways')"><UiGlyph name="check" :size="11" />{{ t('ai.format.changes.lines') }}</span>
              <button v-for="c in changeChips" :key="c.key" type="button" class="fa__chip" :aria-pressed="c.on" :data-testid="`format-change-${c.key}`" @click="c.toggle()">{{ c.label }}</button>
            </div>
          </div>
          <label :for="noteId" class="visually-hidden">{{ t('ai.format.promptNote.title') }}</label>
          <textarea :id="noteId" v-model="note" class="fa__note" rows="2" dir="auto" maxlength="600" :placeholder="t('ai.format.promptNote.placeholder')" :aria-invalid="!!noteError || undefined" data-testid="format-note" />
          <p v-if="noteError" class="fa__err" role="alert">{{ noteError }}</p>
          <div class="fa__go-row">
            <div class="fa__pop-wrap">
              <button type="button" class="fa__pill" :aria-expanded="toolsOpen" aria-haspopup="dialog" @click="toolsOpen = !toolsOpen">{{ toolsLabel }}</button>
              <div v-if="toolsOpen" class="fa__pop fa__pop--up" role="dialog" :aria-label="t('ai.format.addsTitle')">
                <div class="fa__pop-head"><b>{{ t('ai.format.addsTitle') }}</b><button type="button" class="fa__text-btn" data-testid="format-tools-all" @click="choice.setAll(!choice.allOn.value)">{{ choice.allOn.value ? t('ai.format.allOff') : t('ai.format.allOn') }}</button></div>
                <div class="fa__tools" role="group" data-testid="format-tools">
                  <button v-for="tool in FORMAT_TOOLS" :key="tool" type="button" class="fa__chip fa__chip--light" :aria-pressed="choice.isOn(tool)" :data-tool="tool" @click="choice.toggle(tool)">{{ toolName(tool) }}</button>
                </div>
              </div>
            </div>
            <div class="fa__flex" />
            <!-- While it works, the live steps take the button's place: nothing to press twice. -->
            <span v-if="view === 'working'" class="fa__going" role="status"><AiMark :size="18" animate />{{ t('ai.format.working') }}</span>
            <!-- The AI action: peach with the AI mark. Once a result shows, Apply leads and this one steps back. -->
            <button
              v-else
              type="button"
              class="fa__go"
              :class="{ 'is-quiet': !!shown && view === 'preview' }"
              :disabled="goDisabled"
              :aria-busy="busy || undefined"
              data-testid="format-go"
              @click="format()"
            >
              <AiMark :size="18" :animate="busy" />{{ goText }}
            </button>
          </div>
        </div>
      </section>

      <div
        class="fa__divider"
        role="separator"
        aria-orientation="vertical"
        :aria-label="t('ai.format.resize')"
        :aria-valuemin="MIN"
        :aria-valuemax="MAX"
        :aria-valuenow="Math.round(chatPct)"
        tabindex="0"
        @pointerdown="onDividerDown"
        @keydown="onDividerKey"
      ><span /></div>

      <!-- the text -->
      <section class="fa__doc" :aria-label="t('ai.format.previewTitle')">
        <div class="fa__doc-head">
          <div class="fa__seg" role="group" :aria-label="t('ai.format.previewTitle')">
            <button type="button" :aria-pressed="mode === 'formatted'" :disabled="!shown" @click="mode = 'formatted'">{{ t('ai.format.formatted') }}</button>
            <button type="button" :aria-pressed="mode === 'original'" @click="mode = 'original'">{{ t('ai.format.original') }}</button>
            <button type="button" :aria-pressed="mode === 'both'" :disabled="!shown" @click="mode = 'both'">{{ t('ai.format.both') }}</button>
          </div>
          <span v-if="shown" class="fa__meta" data-testid="format-tags">{{ metaLine }}</span>
          <div class="fa__flex" />
          <div v-if="allEdits.length" class="fa__pop-wrap">
            <button type="button" class="fa__pill fa__pill--light fa__pill--edits" :aria-expanded="changesOpen" aria-haspopup="dialog" data-testid="format-changes" @click="changesOpen = !changesOpen">{{ t('ai.format.changes.count', { n: allEdits.length - (viewing ? 0 : reverted.size) }) }}</button>
            <div v-if="changesOpen" class="fa__pop fa__pop--light fa__pop--end" role="dialog" :aria-label="t('ai.format.changes.listTitle')">
              <div class="fa__pop-head"><b>{{ t('ai.format.changes.listTitle') }}</b><button v-if="!viewing" type="button" class="fa__text-btn" @click="undoAll">{{ t('ai.format.changes.undoAll') }}</button></div>
              <ul class="fa__edit-list">
                <li v-for="e in allEdits" :key="e.id" :class="{ 'is-undone': reverted.has(e.id) }">
                  <span dir="auto"><b :class="`is-${e.kind}`">{{ editWord(e) || t('ai.format.changes.none') }}</b> ← {{ e.original || t('ai.format.changes.none') }}<small v-if="e.kind === 'unasked'" class="fa__unasked">{{ t('ai.format.changes.unasked') }}</small></span>
                  <button v-if="!viewing" type="button" class="fa__text-btn" @click="toggleEdit(e.id)">{{ reverted.has(e.id) ? t('ai.format.changes.redo') : t('ai.format.changes.undo') }}</button>
                </li>
              </ul>
            </div>
          </div>
          <div class="fa__pop-wrap">
            <button type="button" class="fa__pill fa__pill--light" :aria-expanded="triesOpen" aria-haspopup="dialog" :disabled="!tryCount" @click="triesOpen = !triesOpen"><UiGlyph name="clock" :size="14" />{{ t('ai.format.tries.button', { n: tryCount }) }}</button>
            <div v-if="triesOpen" class="fa__pop fa__pop--light fa__pop--end" role="dialog" :aria-label="t('ai.format.tries.title')" data-testid="format-tries">
              <b class="fa__pop-title">{{ t('ai.format.tries.title') }}</b>
              <button v-if="suggestion" type="button" class="fa__try-row" :aria-current="!viewing && mode !== 'original' ? 'true' : undefined" @click="closeTry(); mode = 'formatted'">
                <span><b>{{ tryLine(suggestion) }}</b><small>{{ dateTime(suggestion.createdAt) }}<template v-if="suggestion.edits?.length"> · {{ t('ai.format.changes.count', { n: suggestion.edits.length }) }}</template></small></span>
                <em>{{ t('ai.format.tries.current') }}</em>
              </button>
              <button v-for="v in earlier" :key="v.id" type="button" class="fa__try-row" :aria-current="viewing?.id === v.id ? 'true' : undefined" :aria-busy="opening === v.id || undefined" @click="openTry(v)">
                <span><b>{{ tryLine(v) }}</b><small>{{ dateTime(v.createdAt) }}<template v-if="v.editCount"> · {{ t('ai.format.changes.count', { n: v.editCount }) }}</template></small></span>
                <em :class="{ 'is-applied': v.applied }">{{ v.applied ? t('history.applied') : t('ai.format.tries.preview') }}</em>
              </button>
              <button type="button" class="fa__try-row fa__try-row--original" @click="showOriginalFromMenu">
                <span>{{ t('ai.format.tries.original') }}</span>
                <em>{{ t('ai.format.tries.preview') }}</em>
              </button>
            </div>
          </div>
        </div>

        <div class="fa__page" :class="{ 'is-both': mode === 'both' && shown }">
          <div v-if="view === 'loading'" class="fa__skel" aria-busy="true"><UiSkeleton h="22px" w="40%" /><UiSkeleton h="220px" r="10px" /></div>
          <div v-else-if="view === 'working'" class="fa__working" aria-busy="true">
            <FormatSteps :steps="ai.formatSteps[scriptId] ?? []" />
            <span>{{ t('ai.format.workingNote') }}</span>
          </div>
          <template v-else-if="mode === 'original' || !shown">
            <UiEmptyState v-if="empty" class="fa__empty" compact motion="pen" :title="t('empty.format.title')" :text="t('empty.format.text')">
              <UiButton tone="secondary" size="sm" @click="emit('close')">{{ t('empty.format.back') }}</UiButton>
            </UiEmptyState>
            <MarkedPreview v-else :body="editor.body" :marks="[]" :direction="direction" />
          </template>
          <template v-else>
            <div class="fa__col">
              <p v-if="!viewing && suggestion?.warning === 'many_changes'" class="fa__warning" role="status" data-testid="format-warning">{{ t('ai.format.changes.manyWarning') }}</p>
              <span v-if="mode === 'both'" class="fa__col-label">{{ t('ai.format.formatted') }}</span>
              <MarkedPreview :body="shown.body" :marks="shown.marks" :edits="viewing ? shown.edits : shown.edits.filter(e => !reverted.has(e.id))" :undone="viewing ? [] : shown.undone" :toggle="!viewing" :direction="direction" data-testid="format-preview" @edit="toggleEdit" />
            </div>
            <div v-if="mode === 'both'" class="fa__col fa__col--original">
              <span class="fa__col-label">{{ t('ai.format.original') }}</span>
              <MarkedPreview :body="editor.body" :marks="[]" :direction="direction" />
            </div>
          </template>
        </div>

        <footer v-if="view === 'preview' && shown" class="fa__foot">
          <button v-if="viewing" type="button" class="fa__ghost" :disabled="busy" @click="closeTry">{{ t('library.back') }}</button>
          <button v-else type="button" class="fa__ghost" :disabled="busy" data-testid="format-discard" @click="discard">{{ t('ai.format.discard') }}</button>
          <div class="fa__flex" />
          <UiButton class="fa__apply" :loading="busy" :disabled="editor.readOnly" data-testid="format-apply" @click="apply">{{ viewing ? t('ai.format.applyTry') : t('ai.format.apply') }}</UiButton>
        </footer>
        <p v-if="view === 'preview' && spentLine" class="fa__spent" data-testid="format-spent">{{ spentLine }}</p>
      </section>
    </div>

    <UiDialog v-if="deleting" v-model:open="deletingOpen" :title="t('ai.format.saved.deleteTitle', { name: deleting.name })">
      <p class="ui-lede">{{ t('ai.format.saved.deleteLede') }}</p>
      <template #actions>
        <UiButton tone="danger" :loading="deletingBusy" data-testid="format-saved-delete-confirm" @click="removeStyle">{{ t('ai.format.saved.deleteConfirm') }}</UiButton>
        <UiButton tone="secondary" :disabled="deletingBusy" @click="deletingOpen = false">{{ t('library.back') }}</UiButton>
      </template>
    </UiDialog>
  </section>
</template>
