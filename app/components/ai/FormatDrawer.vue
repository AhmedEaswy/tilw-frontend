<script setup lang="ts">
/**
 * Format for reading: cost, formatting, preview, and refusals or failures (spec 005 US1). A full-screen window on the
 * stage colours (design canvas M). Wide: your script → what Tilw adds + style → preview or result. Phone: the tools
 * and style as one screen, the result as another.
 *
 * The cost and how it is paid show before anything is spent (US1 #1). Formatting can take a minute; the request keeps
 * going in the store if the drawer closes, and the waiting suggestion opens again later (research R7). Apply is a
 * versioned save: pending edits are saved first, and a newer copy elsewhere answers `conflict` (US1 #5, #6).
 *
 * Feature 012 (canvas M): "What Tilw adds" is a sideways-scrolling strip of tool badges (all on by default, each a
 * toggle) and a style (Natural, Short lines, Calm, Punchy, Minimal, or a custom style). The result shows the style and
 * tools as tags, with Discard · Apply (and Restyle on the phone), and "Earlier tries" from history that apply again with no new
 * charge. Buttons never show credits; the cost is information on the screen only.
 */
import { FORMAT_STYLES, FORMAT_TOOLS, isPortError, PortError, type AiProvider, type FormatEstimate, type FormatStyle, type FormatSuggestion, type FormatTool, type ScriptVersion, type ScriptVersionSummary } from '~/services/types'
import type { AiErrorKind } from '~/services/ai/errors'
import { PROVIDER_NAMES } from '~/components/brand/ProviderMark.vue'
import { formatSample } from '~/utils/formatSample'

const props = defineProps<{ scriptId: string; direction: 'rtl' | 'ltr' }>()
const emit = defineEmits<{ close: [] }>()
const { t } = useI18n()
const ai = useAiStore()
const editor = useEditorStore()
const plan = usePlanStore()
const upgrade = useUpgrade()
const { show } = useToast()
const { credits, errorCopy, dateTime } = useAiText()
const panel = ref<HTMLElement>()

type View = 'loading' | 'cost' | 'working' | 'preview' | 'error'
const view = ref<View>('loading')
const estimate = ref<FormatEstimate | null>(null)
const error = ref<{ kind: AiErrorKind; title: string; text: string } | null>(null)
const showOriginal = ref(false)
const busy = ref(false)
const live = ref('')

const suggestion = computed<FormatSuggestion | null>(() => ai.suggestions[props.scriptId] ?? null)
const working = computed(() => !!ai.formatting[props.scriptId])

// ---------- feature 012: tools and style ----------
const choice = useFormatChoice()
const ruleError = ref('')
const ruleId = useId()
const toolsHelpId = useId()
const toolName = (tool: FormatTool) => t(`ai.format.tools.${tool}`)
const styleName = (style: FormatStyle) => t(`ai.format.styles.${style}.name`)
const toolsCount = computed(() => t('ai.format.toolsCount', { n: choice.tools.value.length, total: FORMAT_TOOLS.length }))
const toolsHelp = computed(() => {
  const on = choice.tools.value
  if (on.length === FORMAT_TOOLS.length) return t('ai.format.toolsAllHelp')
  if (!on.length) return t('ai.format.toolsNoneHelp')
  return t('ai.format.toolsSomeHelp', { tools: on.map(toolName).join(t('ai.format.listSep')) })
})
/** Result tags: the style, then "All tools" or the names of the tools that were on. */
function tagsOf(s: { style?: FormatStyle | null; tools?: FormatTool[] | null }) {
  const tools = s.tools ?? [...FORMAT_TOOLS]
  return [
    styleName(s.style ?? 'natural'),
    ...(tools.length === FORMAT_TOOLS.length ? [t('ai.format.allTools')] : tools.length ? tools.map(toolName) : [t('ai.format.noTools')]),
  ]
}
const strip = ref<HTMLElement>()
const stripEnd = ref(false)
function onStripScroll() {
  const el = strip.value
  if (!el) return
  // The fade sits at the row's end edge (left in Arabic) and goes once the row is scrolled to its end.
  stripEnd.value = Math.abs(el.scrollLeft) + el.clientWidth >= el.scrollWidth - 2
}

/**
 * The strip is a slider for the mouse too: drag it sideways (touch scrolls it natively), and the wheel scrolls it
 * sideways. A drag past a few pixels is a scroll, not a press, so the badge under the pointer doesn't toggle.
 */
const stripDragging = ref(false)
let drag: { id: number; x: number; left: number; moved: boolean } | null = null
function onStripDown(e: PointerEvent) {
  const el = strip.value
  if (!el || e.pointerType !== 'mouse' || e.button !== 0 || el.scrollWidth <= el.clientWidth) return
  // A press on the row's own scrollbar belongs to the scrollbar.
  if (e.target === el && e.offsetY >= el.clientHeight) return
  drag ={ id: e.pointerId, x: e.clientX, left: el.scrollLeft, moved: false }
}
function onStripMove(e: PointerEvent) {
  const el = strip.value
  if (!el || !drag || e.pointerId !== drag.id) return
  const dx = e.clientX - drag.x
  if (!drag.moved && Math.abs(dx) < 5) return
  if (!drag.moved) {
    drag.moved = true
    stripDragging.value = true
    el.setPointerCapture(e.pointerId)
  }
  // Same sign in both directions: in Arabic scrollLeft runs negative from the start (right) edge.
  el.scrollLeft = drag.left - dx
}
function onStripUp(e: PointerEvent) {
  if (!drag || e.pointerId !== drag.id) return
  if (drag.moved) strip.value?.releasePointerCapture(e.pointerId)
  // Leave the flag on for the click that follows this release, so it is swallowed.
  const moved = drag.moved
  drag = null
  if (moved) setTimeout(() => (stripDragging.value = false))
  else stripDragging.value = false
}
function onStripClick(e: MouseEvent) {
  if (!stripDragging.value) return
  e.preventDefault()
  e.stopPropagation()
}
function onStripWheel(e: WheelEvent) {
  const el = strip.value
  if (!el || el.scrollWidth <= el.clientWidth || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return
  e.preventDefault()
  el.scrollLeft += getComputedStyle(el).direction === 'rtl' ? -e.deltaY : e.deltaY
}

// ---------- feature 012: earlier tries (from history) ----------
const tries = ref<ScriptVersionSummary[]>([])
const viewing = ref<ScriptVersion | null>(null)
const opening = ref('')
async function loadTries() {
  try {
    const all = await useServices().scripts.listVersions(props.scriptId)
    tries.value = all.filter(v => v.reason === 'format_try')
  } catch {
    tries.value = []
  }
}
const earlier = computed(() => tries.value.filter(v => v.id !== suggestion.value?.versionId))
async function openTry(v: ScriptVersionSummary) {
  if (opening.value) return
  opening.value = v.id
  try {
    viewing.value = await useServices().scripts.getVersion(props.scriptId, v.id)
    showOriginal.value = false
    view.value = 'preview'
  } catch (e) {
    fail(e)
  } finally {
    opening.value = ''
  }
}
/** Leave an earlier try: back to the waiting suggestion, or to the tools and style. */
function closeTry() {
  viewing.value = null
  if (!suggestion.value) void loadCost()
}
/** What the preview shows: an earlier try being looked at, or the waiting suggestion. */
const shown = computed(() => (viewing.value ? { body: viewing.value.body, marks: viewing.value.marks, style: viewing.value.style, tools: viewing.value.tools } : suggestion.value))

/** The cost and balance beside the result. A failure here only leaves them out: the result still works. */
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
  if (working.value) {
    view.value = 'working'
    void refreshEstimate()
    return
  }
  if (suggestion.value) {
    view.value = 'preview'
    void refreshEstimate()
    return
  }
  if (!(props.scriptId in ai.suggestions)) {
    const s = await ai.loadSuggestion(props.scriptId).catch(() => null)
    if (s) {
      view.value = 'preview'
      void refreshEstimate()
      return
    }
  }
  await loadCost()
})
// A request started before the drawer opened finishes while it is open.
watch(working, (w) => {
  if (!w && view.value === 'working' && suggestion.value) {
    view.value = 'preview'
    live.value = t('ai.format.ready')
  }
})
onKeyStroke('Escape', () => emit('close'))

function fail(e: unknown) {
  const copy = errorCopy(e)
  error.value = copy
  view.value = 'error'
  live.value = copy.title
}

const words = computed(() => estimate.value?.words ?? editor.words)
const empty = computed(() => !editor.body.trim())
const ownKey = computed(() => estimate.value?.ownKey ?? null)
const paidLine = computed(() => {
  const e = estimate.value
  if (!e) return ''
  if (e.paidWith === 'own_key' && e.ownKey) return t('ai.format.paidOwnKey', { provider: providerName(e.ownKey.provider), last4: e.ownKey.last4 })
  if (e.ownKey && e.ownKey.reason) return t('ai.format.keyNotUsed')
  if (e.ownKey && !e.ownKey.usable) return t('ai.format.keyFailing')
  return t('ai.format.paidCredits')
})
const shortCopy = computed(() => {
  const e = estimate.value
  if (!e || e.enough) return null
  return errorCopy(new PortError('limit_reached', undefined, undefined, { key: 'ai.credits_monthly', value: null, usage: null }, { balance: e.balance, cost: e.credits }))
})
const canFormat = computed(() => !!estimate.value?.enough && !empty.value && !editor.readOnly && !busy.value)

function providerName(p: AiProvider) {
  return PROVIDER_NAMES[p]
}

/**
 * Pending edits are saved first (US1 #5). Anything short of a clean save stops here: Apply would drop the unsaved
 * edits (adoptRestored clears the draft and undo), and Format would charge for the older saved text.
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
/** Back from the save message: to the waiting suggestion, or to the cost. */
function back() {
  error.value = null
  if (suggestion.value) view.value = 'preview'
  else void loadCost()
}

async function format(useCredits = false) {
  if (busy.value) return
  ruleError.value = ''
  if (!choice.ruleOk.value) {
    ruleError.value = t('ai.format.rule.length')
    return
  }
  busy.value = true
  error.value = null
  try {
    // The suggestion is made from the saved text.
    if (!(await savedFirst())) return
    view.value = 'working'
    live.value = t('ai.format.working')
    const rule = choice.cleanRule.value
    await ai.format(props.scriptId, {
      useCredits,
      tools: [...choice.tools.value],
      style: choice.style.value,
      ...(choice.style.value === 'custom' ? { customRule: rule } : {}),
    })
    madeRule.value = rule
    showOriginal.value = false
    void refreshEstimate()
    viewing.value = null
    view.value = 'preview'
    live.value = t('ai.format.ready')
    void loadTries()
  } catch (e) {
    // A refused custom style costs nothing: say why next to the field.
    if (isPortError(e, 'validation') && e.fields?.customRule) {
      ruleError.value = t(`ai.format.rule.${e.fields.customRule}`)
      view.value = 'cost'
      live.value = ruleError.value
      return
    }
    fail(e)
  } finally {
    busy.value = false
  }
}

/** Phone: back to the tools and style, to format again (the waiting suggestion is replaced only once a new one is made). */
function restyle() {
  viewing.value = null
  void loadCost()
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
      const s = await ai.apply(props.scriptId)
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
const expires = computed(() => (suggestion.value ? dateTime(suggestion.value.expiresAt) : ''))
const spentLine = computed(() => {
  const s = suggestion.value
  if (!s || viewing.value) return ''
  return s.paidWith === 'own_key' ? t('ai.format.spentOwnKey') : t('ai.format.spent', { cost: credits(s.credits), balance: ai.balance ?? s.balance })
})
// Feature 012: buttons never carry a credit amount.
const goLabel = computed(() => (estimate.value?.paidWith === 'own_key' ? t('ai.format.goOwnKey') : t('ai.format.goPlain')))
const tryLine = (v: ScriptVersionSummary) => t('ai.format.tryLine', { style: styleName(v.style ?? 'natural'), n: (v.tools ?? FORMAT_TOOLS).length })

// ---------- canvas M: the window ----------
const sample = computed(() => formatSample(editor.body, choice.style.value, choice.tools.value))
/** The custom rule behind the shown suggestion; unknown for one made earlier, so it counts as unchanged. */
const madeRule = ref<string | null>(null)
/** The choice differs from what is shown, so formatting again is offered beside the result. */
const dirty = computed(() => {
  const s = shown.value
  if (view.value !== 'preview' || !s) return false
  const style = s.style ?? 'natural'
  const tools = s.tools ?? [...FORMAT_TOOLS]
  return choice.style.value !== style
    || [...choice.tools.value].sort().join() !== [...tools].sort().join()
    || (style === 'custom' && madeRule.value !== null && choice.cleanRule.value !== madeRule.value)
})
const showGo = computed(() => view.value === 'cost' || dirty.value)
const ruleMissing = computed(() => choice.style.value === 'custom' && !choice.cleanRule.value)
const goText = computed(() => (ruleMissing.value ? t('ai.format.writeRule') : dirty.value ? t('ai.format.goAgain') : goLabel.value))
const costText = computed(() => {
  const e = estimate.value
  if (!e) return ''
  return t('ai.format.scriptMeta', { words: words.value, cost: e.paidWith === 'own_key' ? t('ai.tools.formatOwnKey') : credits(e.credits) })
})
const madeAt = computed(() => {
  const at = viewing.value?.createdAt ?? suggestion.value?.createdAt
  return at ? t('ai.format.formattedAt', { when: dateTime(at) }) : ''
})
/** Phone result: "⋯" shows the earlier tries under the text. */
const more = ref(false)
watch(view, () => {
  more.value = false
  nextTick(onStripScroll)
})
</script>

<template>
  <section
    ref="panel"
    class="format-drawer"
    :class="`is-${view}`"
    role="dialog"
    aria-modal="true"
    :aria-label="t('ai.format.title')"
    tabindex="-1"
    data-testid="format-drawer"
  >
    <header class="format-drawer__head">
      <button type="button" class="format-drawer__back" :aria-label="`${t('ai.format.editor')} · ${t('ai.common.close')}`" @click="emit('close')">
        <span class="format-drawer__chev" aria-hidden="true" />{{ t('ai.format.editor') }}
      </button>
      <b class="format-drawer__name" dir="auto">{{ editor.title }}</b>
      <span v-if="estimate" class="format-drawer__bal" data-testid="format-balance">{{ t('ai.format.balanceNow', { n: estimate.balance }) }}</span>
      <h2 class="format-drawer__phone-title">{{ t('ai.format.pickStyle') }}</h2>
      <button type="button" class="format-drawer__x" :aria-label="t('ai.common.close')" @click="emit('close')"><UiGlyph name="close" :size="18" /></button>
    </header>
    <div class="format-drawer__hero">
      <h2>{{ t('ai.format.heroTitle') }}</h2>
      <p>{{ t('ai.format.heroSub') }}</p>
    </div>
    <p class="visually-hidden" aria-live="polite">{{ live }}</p>

    <div class="format-drawer__main">
      <!-- your script, with what formatting it costs (shown before anything is spent) -->
      <section class="format-drawer__script" :aria-label="t('ai.format.yourScript')">
        <span class="format-drawer__over">{{ t('ai.format.yourScript') }}</span>
        <p class="format-drawer__orig" dir="auto" tabindex="0">{{ editor.body }}</p>
        <div v-if="estimate" class="format-drawer__meta" data-testid="format-cost">
          <span>{{ costText }}</span>
          <span v-if="estimate.ownKey">{{ paidLine }}</span>
        </div>
      </section>
      <div class="format-drawer__link-line format-drawer__link-line--first" aria-hidden="true" />

      <!-- what Tilw adds, and the style -->
      <section class="format-drawer__pick" :aria-label="t('ai.format.pickStyle')">
        <div class="format-drawer__pick-scroll">
          <div class="format-drawer__adds">
            <h3 :id="`${toolsHelpId}-h`" class="format-drawer__h3">{{ t('ai.format.addsTitle') }}</h3>
            <div class="format-drawer__strip-wrap" :class="{ 'is-end': stripEnd }">
              <div
                ref="strip"
                class="format-drawer__strip"
                :class="{ 'is-dragging': stripDragging }"
                role="group"
                :aria-labelledby="`${toolsHelpId}-h`"
                :aria-describedby="toolsHelpId"
                data-testid="format-tools"
                @scroll="onStripScroll"
                @pointerdown="onStripDown"
                @pointermove="onStripMove"
                @pointerup="onStripUp"
                @pointercancel="onStripUp"
                @click.capture="onStripClick"
                @wheel="onStripWheel"
              >
                <button
                  v-for="tool in FORMAT_TOOLS"
                  :key="tool"
                  type="button"
                  class="format-drawer__tool"
                  :aria-pressed="choice.isOn(tool)"
                  :data-tool="tool"
                  @click="choice.toggle(tool)"
                >
                  <span class="format-drawer__tick" aria-hidden="true"><UiGlyph v-if="choice.isOn(tool)" name="check" :size="12" /></span>{{ toolName(tool) }}
                </button>
              </div>
            </div>
            <div class="format-drawer__tools-row">
              <span aria-live="polite">{{ toolsCount }}</span>
              <button type="button" class="format-drawer__text-btn" data-testid="format-tools-all" @click="choice.setAll(!choice.allOn.value)">{{ choice.allOn.value ? t('ai.format.allOff') : t('ai.format.allOn') }}</button>
            </div>
            <p :id="toolsHelpId" class="format-drawer__help">{{ toolsHelp }}</p>
          </div>

          <div class="format-drawer__styles" role="radiogroup" :aria-labelledby="`${ruleId}-h`">
            <h3 :id="`${ruleId}-h`" class="format-drawer__h3">{{ t('ai.format.styleTitle') }}</h3>
            <label v-for="s in FORMAT_STYLES" :key="s" class="format-drawer__style" :class="{ 'is-on': choice.style.value === s, 'is-add': s === 'custom' }" :title="t(`ai.format.styles.${s}.hint`)">
              <input v-model="choice.style.value" type="radio" name="format-style" :value="s" :data-testid="`format-style-${s}`">
              <span class="format-drawer__style-text">
                <span>{{ s === 'custom' ? t('ai.format.addCustom') : styleName(s) }}</span>
                <small v-if="s !== 'custom'">{{ t(`ai.format.styles.${s}.hint`) }}</small>
              </span>
              <UiGlyph v-if="choice.style.value === s" name="check" :size="16" />
            </label>
            <div v-if="choice.style.value === 'custom'" class="format-drawer__custom">
              <label :for="ruleId" class="visually-hidden">{{ t('ai.format.rule.label') }}</label>
              <textarea
                :id="ruleId"
                v-model="choice.rule.value"
                rows="3"
                dir="auto"
                maxlength="600"
                :placeholder="t('ai.format.rule.placeholder')"
                :aria-invalid="!!ruleError || undefined"
                :aria-describedby="`${ruleId}-n ${ruleId}-e`"
                data-testid="format-rule"
              />
              <span :id="`${ruleId}-n`" class="format-drawer__count">{{ t('ai.format.rule.count', { n: choice.ruleLength.value }) }}</span>
              <p v-if="ruleError" :id="`${ruleId}-e`" class="format-drawer__err" role="alert">{{ ruleError }}</p>
            </div>
          </div>

          <template v-if="view === 'cost'">
            <AiMessage v-if="editor.readOnly" :title="t('ai.errors.read_only.title')" :text="t('ai.format.readOnly')" />
            <!-- Nothing to format yet: the logo writes itself, and back to the editor to write. -->
            <UiEmptyState v-else-if="empty" class="format-drawer__empty" compact motion="pen" :title="t('empty.format.title')" :text="t('empty.format.text')">
              <UiButton tone="secondary" size="sm" @click="emit('close')">{{ t('empty.format.back') }}</UiButton>
            </UiEmptyState>
            <AiMessage v-else-if="shortCopy" :title="shortCopy.title" :text="shortCopy.text" data-testid="format-short">
              <template #actions>
                <UiButton v-if="!plan.isPro && upgrade.available.value" @click="upgrade.open()">{{ t('ai.common.upgrade') }}</UiButton>
                <UiButton tone="secondary" to="/app/settings/ai">{{ t('ai.common.creditsLink') }}</UiButton>
              </template>
            </AiMessage>
          </template>

          <!-- Earlier tries: from the script's history, applied again with no new charge -->
          <div v-if="(view === 'cost' || view === 'preview') && earlier.length" class="format-drawer__tries" data-testid="format-tries">
            <h3 class="format-drawer__h3">{{ t('ai.format.earlierTries') }}</h3>
            <ul>
              <li v-for="v in earlier" :key="v.id">
                <button type="button" :aria-busy="opening === v.id || undefined" :aria-current="viewing?.id === v.id ? 'true' : undefined" @click="openTry(v)">
                  <span>{{ tryLine(v) }}</span>
                  <small>{{ dateTime(v.createdAt) }}</small>
                  <span class="format-drawer__tag">{{ v.applied ? t('history.applied') : t('history.notApplied') }}</span>
                </button>
              </li>
            </ul>
          </div>
        </div>
        <div v-if="showGo" class="format-drawer__go">
          <UiButton block :disabled="!canFormat || ruleMissing" :loading="busy" data-testid="format-go" @click="format()">{{ goText }}</UiButton>
          <span v-if="estimate" class="format-drawer__go-note">{{ costText }} · {{ t('ai.format.balanceNow', { n: estimate.balance }) }}</span>
        </div>
      </section>
      <div class="format-drawer__link-line" aria-hidden="true" />

      <!-- preview before formatting; then progress, the result or what went wrong -->
      <section class="format-drawer__stage" :aria-label="view === 'preview' ? t('ai.format.previewTitle') : t('ai.format.previewLabel')">
        <div v-if="view === 'loading'" class="format-drawer__skel" aria-busy="true"><UiSkeleton h="22px" w="40%" /><UiSkeleton h="220px" r="10px" /><UiSkeleton h="48px" r="8px" /></div>

        <template v-else-if="view === 'cost'">
          <div class="format-drawer__stage-head">
            <span class="format-drawer__over">{{ t('ai.format.previewLabel') }}</span>
            <small>{{ t('ai.format.previewSub') }}</small>
          </div>
          <div class="format-drawer__sample" aria-hidden="true">
            <MarkedPreview :body="sample.body" :marks="sample.marks" :direction="direction" />
          </div>
        </template>

        <div v-else-if="view === 'working'" class="format-drawer__working" aria-busy="true">
          <LogoMotion motion="load" :width="64" />
          <b>{{ t('ai.format.working') }}</b>
          <span>{{ t('ai.format.workingNote') }}</span>
        </div>

        <template v-else-if="view === 'preview' && shown">
          <div class="format-drawer__bar">
            <button type="button" class="format-drawer__round" :aria-label="`${t('ai.format.editor')} · ${t('ai.common.close')}`" @click="emit('close')"><span class="format-drawer__chev" aria-hidden="true" /></button>
            <div class="format-drawer__seg" role="group" :aria-label="t('ai.format.previewTitle')">
              <button type="button" :aria-pressed="!showOriginal" @click="showOriginal = false">{{ t('ai.format.formatted') }}</button>
              <button type="button" :aria-pressed="showOriginal" @click="showOriginal = true">{{ t('ai.format.original') }}</button>
            </div>
            <button type="button" class="format-drawer__round" :class="{ 'is-hidden': !earlier.length }" :aria-label="t('ai.format.more')" :aria-expanded="more" @click="more = !more"><UiGlyph name="more" :size="18" /></button>
          </div>
          <article class="format-drawer__result">
            <span class="format-drawer__when">{{ madeAt }}</span>
            <b class="format-drawer__result-title" dir="auto">{{ editor.title }}</b>
            <ul class="format-drawer__tags" :aria-label="t('ai.format.tagsLabel')" data-testid="format-tags">
              <li v-if="viewing" class="format-drawer__tag">{{ t('ai.format.earlierTry') }}</li>
              <li v-for="tag in tagsOf(shown)" :key="tag" class="format-drawer__tag">{{ tag }}</li>
            </ul>
            <div class="format-drawer__text" tabindex="0">
              <!-- Original shows plain text: the words before any formatting. -->
              <MarkedPreview v-if="showOriginal" :body="editor.body" :marks="[]" :direction="direction" />
              <MarkedPreview v-else :body="shown.body" :marks="shown.marks" :direction="direction" data-testid="format-preview" />
              <div v-if="more && earlier.length" class="format-drawer__tries format-drawer__tries--more">
                <h3 class="format-drawer__h3">{{ t('ai.format.earlierTries') }}</h3>
                <ul>
                  <li v-for="v in earlier" :key="v.id">
                    <button type="button" :aria-busy="opening === v.id || undefined" @click="openTry(v)">
                      <span>{{ tryLine(v) }}</span>
                      <small>{{ dateTime(v.createdAt) }}</small>
                      <span class="format-drawer__tag">{{ v.applied ? t('history.applied') : t('history.notApplied') }}</span>
                    </button>
                  </li>
                </ul>
              </div>
            </div>
          </article>
          <footer class="format-drawer__foot">
            <p class="format-drawer__same">
              <span>{{ viewing ? t('ai.format.tryNoCharge') : t('ai.format.sameShort', { when: expires }) }}</span>
              <span v-if="spentLine">{{ spentLine }}</span>
            </p>
            <div class="format-drawer__acts">
              <div class="format-drawer__minor">
                <button type="button" class="format-drawer__phone-only" :disabled="busy || editor.readOnly" data-testid="format-restyle" @click="restyle">{{ t('ai.format.restyle') }}</button>
                <button v-if="viewing" type="button" :disabled="busy" @click="closeTry">{{ t('library.back') }}</button>
                <button v-else type="button" :disabled="busy" data-testid="format-discard" @click="discard">{{ t('ai.format.discard') }}</button>
              </div>
              <UiButton class="format-drawer__apply" :loading="busy" :disabled="editor.readOnly" data-testid="format-apply" @click="apply">{{ viewing ? t('ai.format.applyTry') : t('ai.format.apply') }}</UiButton>
            </div>
          </footer>
        </template>

        <!-- errors: own key refused, failures, negative balance -->
        <div v-else-if="view === 'error' && error" class="format-drawer__problem">
          <AiMessage :title="error.title" :text="error.text" :tone="errorTone" data-testid="format-error">
            <template #actions>
              <template v-if="error.kind === 'key_refused'">
                <UiButton :loading="busy" @click="format(true)">{{ t('ai.format.useCreditsPlain') }}</UiButton>
                <UiButton tone="secondary" to="/app/settings/ai">{{ t('ai.format.checkKey') }}</UiButton>
              </template>
              <template v-else-if="error.kind === 'conflict'">
                <UiButton :loading="busy" @click="loadCost()">{{ t('ai.format.formatAgain') }}</UiButton>
                <UiButton tone="secondary" @click="discard">{{ t('ai.format.discard') }}</UiButton>
              </template>
              <template v-else-if="error.kind === 'credits' || error.kind === 'negative'">
                <UiButton v-if="!plan.isPro && upgrade.available.value" @click="upgrade.open()">{{ t('ai.common.upgrade') }}</UiButton>
                <UiButton tone="secondary" to="/app/settings/ai">{{ t('ai.common.creditsLink') }}</UiButton>
              </template>
              <template v-else-if="error.kind === 'words_limit'">
                <UiButton v-if="!plan.isPro && upgrade.available.value" @click="upgrade.open()">{{ t('ai.common.upgrade') }}</UiButton>
                <UiButton tone="secondary" @click="emit('close')">{{ t('ai.common.close') }}</UiButton>
              </template>
              <template v-else-if="error.kind === 'save_failed'">
                <UiButton tone="secondary" @click="back">{{ t('library.back') }}</UiButton>
              </template>
              <template v-else-if="error.kind === 'read_only'">
                <UiButton tone="secondary" @click="emit('close')">{{ t('ai.common.close') }}</UiButton>
              </template>
              <template v-else>
                <UiButton tone="secondary" @click="loadCost()">{{ t('ai.common.retry') }}</UiButton>
              </template>
            </template>
          </AiMessage>
          <span v-if="ownKey && error.kind === 'key_refused'" class="ui-note">{{ providerName(ownKey.provider) }} ••••{{ ownKey.last4 }}</span>
        </div>
      </section>
    </div>
  </section>
</template>
