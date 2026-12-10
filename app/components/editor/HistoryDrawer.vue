<script setup lang="ts">
/**
 * Script history (R2-9 `262:954`) in the reading-settings drawer style (6:28): a side panel on desktop, a bottom sheet
 * on phones. Lists versions newest first (relative time, word count, reason), previews one read-only (the editor's
 * text stays unchanged), and restores it after confirming. A read-only script can view but not restore (US5 #4).
 *
 * Feature 012: a format try reads "Format try · Short lines · 7 tools" with an Applied / Not applied badge, opens in
 * the reader's look (MarkedPreview), and "Apply this try" applies it as a new version with no new charge. A try is
 * never shown as the current script.
 */
import { FORMAT_TOOLS, isPortError, type ScriptVersion, type ScriptVersionSummary } from '~/services/types'
import { qk } from '~/services/query/keys'

const props = defineProps<{ scriptId: string }>()
const emit = defineEmits<{ close: [] }>()
const { t, locale } = useI18n()
const editor = useEditorStore()
const plan = usePlanStore()
const upgrade = useUpgrade()
const limitError = useLimitError()
const errorText = useErrorText()
const { show } = useToast()
const titleId = useId()

// Fetched again each time the drawer opens (a save may have added a version since).
const history = useResource({ key: () => qk.scripts.history(props.scriptId), load: () => useServices().scripts.listVersions(props.scriptId), staleTime: 0 })
const versions = computed(() => history.data.value ?? null)
const error = computed(() => (history.error.value ? errorText(history.error.value) : ''))
const preview = ref<ScriptVersion | null>(null)
const previewing = ref<string | null>(null)
const confirming = ref(false)
const restoring = ref(false)
const panel = ref<HTMLElement>()

onMounted(() => nextTick(() => panel.value?.focus()))
onKeyStroke('Escape', () => (confirming.value ? (confirming.value = false) : emit('close')))

async function open(v: ScriptVersionSummary) {
  previewing.value = v.id
  try {
    preview.value = await useServices().scripts.getVersion(props.scriptId, v.id)
  } catch (e) {
    show(errorText(e), 'error')
  } finally {
    previewing.value = null
  }
}

const isTry = (v: { reason: ScriptVersionSummary['reason'] }) => v.reason === 'format_try'
/** "Format try · Short lines · 7 tools" for a try; the reason for any other version. */
function reasonLine(v: ScriptVersionSummary) {
  if (!isTry(v)) return t(`history.reason.${v.reason}`)
  return t('history.tryLine', { style: t(`ai.format.styles.${v.style ?? 'natural'}.name`), n: (v.tools ?? FORMAT_TOOLS).length })
}

async function restore() {
  if (!preview.value) return
  restoring.value = true
  try {
    // A format try is applied (its words must still match); any other version is restored.
    const s = isTry(preview.value) ? await editor.applyTry(preview.value.id) : await editor.restoreVersion(preview.value.id)
    confirming.value = false
    if (s) {
      show(isTry(preview.value) ? t('ai.format.applied') : t('history.restored'), 'success', 6000)
      emit('close')
    } else {
      emit('close') // conflict: the release-1 conflict screen takes over
    }
  } catch (e) {
    confirming.value = false
    if (isPortError(e, 'conflict') && e.fields?.reason === 'earlier_text') show(t('history.earlierText'), 'info', 8000)
    else if (!limitError.handle(e)) show(errorText(e), 'error')
  } finally {
    restoring.value = false
  }
}

const keepLine = computed(() => {
  const n = plan.limit('history.versions')
  const days = plan.limit('history.days')
  if (typeof n === 'number') return t('history.keepN', { n })
  if (typeof days === 'number') return t('history.keepDays', { n: days })
  return t('history.keepAll')
})
const paragraphs = computed(() => splitParagraphs(preview.value?.body ?? ''))
</script>

<template>
  <div class="ui-scrim" aria-hidden="true" @click="emit('close')" />
  <section ref="panel" class="ui-drawer history-drawer" role="dialog" aria-modal="true" :aria-labelledby="titleId" tabindex="-1">
    <header class="ui-drawer__head history-drawer__head">
      <button v-if="preview" type="button" class="history-drawer__back" @click="preview = null"><UiGlyph name="back" :size="20" />{{ t('history.list') }}</button>
      <h2 :id="titleId" class="history-drawer__title">{{ preview ? t('history.previewTitle') : t('history.title') }}</h2>
      <UiButton size="sm" tone="secondary" class="history-drawer__done" @click="emit('close')">{{ t('common.close') }}</UiButton>
    </header>

    <div class="history-drawer__scroll">
      <!-- preview -->
      <template v-if="preview">
        <span class="ui-chip history-drawer__chip">{{ isTry(preview) ? t('history.tryChip') : t('history.previewChip') }}</span>
        <p class="history-drawer__when">{{ relativeTime(preview.createdAt, locale) }} · {{ reasonLine(preview) }} · {{ preview.wordCount }} {{ unitFor(preview.wordCount, 'word', locale) }}</p>
        <!-- A format try shows in the reader's look, with its marks. -->
        <MarkedPreview v-if="isTry(preview)" :body="preview.body" :marks="preview.marks" :direction="preview.direction" data-testid="history-try" />
        <article v-else class="history-drawer__text" :dir="preview.direction === 'auto' ? 'auto' : preview.direction">
          <h3 dir="auto">{{ preview.title }}</h3>
          <p v-for="(para, i) in paragraphs" :key="i" dir="auto">{{ para }}</p>
        </article>
        <p v-if="editor.readOnly" class="history-drawer__ro">{{ t('history.readOnly') }}</p>
      </template>

      <!-- list -->
      <template v-else>
        <UiBanner v-if="error" tone="error">{{ error }}</UiBanner>
        <div v-else-if="!versions" class="history-drawer__skel" aria-busy="true"><UiSkeleton v-for="i in 3" :key="i" h="62px" r="8px" /></div>
        <!-- No versions yet: when the first ones come, on a 10-minute line. -->
        <UiEmptyState v-else-if="!versions.length" class="history-drawer__none" compact motion="load" :title="t('empty.history.title')" :text="t('empty.history.text')">
          <template #demo>
            <ol class="history-drawer__demo">
              <li class="is-now">{{ t('empty.history.now') }}</li>
              <li>{{ t('empty.history.after', { n: 10 }) }}</li>
              <li>{{ t('empty.history.after', { n: 20 }) }}</li>
            </ol>
          </template>
        </UiEmptyState>
        <ul v-else class="history-drawer__list">
          <li v-for="v in versions" :key="v.id">
            <button type="button" :aria-busy="previewing === v.id || undefined" @click="open(v)">
              <span class="history-drawer__main">
                <b>{{ relativeTime(v.createdAt, locale) }}</b>
                <small>{{ reasonLine(v) }} · {{ v.wordCount }} {{ unitFor(v.wordCount, 'word', locale) }}</small>
              </span>
              <span v-if="isTry(v)" class="history-drawer__badge" :class="{ 'is-applied': v.applied }">{{ v.applied ? t('history.applied') : t('history.notApplied') }}</span>
              <UiGlyph name="arr" :size="16" />
            </button>
          </li>
        </ul>
        <p class="history-drawer__keep">{{ keepLine }}<template v-if="!plan.isPro && plan.my && upgrade.available.value"> <button type="button" class="history-drawer__link" @click="upgrade.open()">{{ t('history.morePro') }}</button></template></p>
      </template>
    </div>

    <footer v-if="preview" class="ui-drawer__foot">
      <UiButton block :disabled="editor.readOnly" data-testid="history-restore" @click="confirming = true">{{ isTry(preview) ? t('history.applyTry') : t('history.restore') }}</UiButton>
    </footer>

    <UiDialog v-model:open="confirming" :title="preview && isTry(preview) ? t('history.applyTryTitle') : t('history.confirmTitle')">
      <p>{{ preview && isTry(preview) ? t('history.applyTryLede') : t('history.confirmLede') }}</p>
      <template #actions>
        <UiButton :loading="restoring" @click="restore">{{ preview && isTry(preview) ? t('history.applyTry') : t('history.restore') }}</UiButton>
        <UiButton tone="secondary" @click="confirming = false">{{ t('library.back') }}</UiButton>
      </template>
    </UiDialog>
  </section>
</template>
