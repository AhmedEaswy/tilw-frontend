<script setup lang="ts">
/**
 * Script editor (6:19 desktop, 6:21 phone, 6:86 en) with conflict flow (6:72 → 6:73). T050–T055.
 * Document, save and conflict: useEditorDocument; find: useEditorSearch; dictation: useEditorDictation;
 * format for reading: useFormatTool.
 */
import type { DeliveryMark } from '~/services/types'

definePageMeta({ layout: 'app', phoneMinimal: true })
const { t } = useI18n()
const route = useRoute()
const errorText = useErrorText()
const { show } = useToast()

const id = computed(() => String(route.params.id))
const canvas = ref<{ select: (s: number, e: number) => void; focus: () => void }>()
const tools = ref<{ openSearch: () => void }>()
const { editor, direction, minutes, statusLabel, onKeys, download, resolving, inConflictView, saveMine, useTheirs }
  = useEditorDocument(id, { openSearch: () => tools.value?.openSearch() })
useHead({ title: () => `${editor.title || t('library.editor')} · tilwprompter` })

const selection = ref({ start: 0, end: 0 })
/** False until the person has put the cursor somewhere: dictation then goes at the end. */
const placed = ref(false)
const hasSelection = computed(() => editor.body.slice(selection.value.start, selection.value.end).trim().length > 0)
const { query, active, matches, go } = useEditorSearch(() => editor.body, (s, e) => canvas.value?.select(s, e))

// ----- marks -----
const marksOpen = ref(false)
/** With words selected the toolbar is already over them, so bring it back into focus; otherwise list the marks. */
function openMarks() {
  if (hasSelection.value) canvas.value?.select(selection.value.start, selection.value.end)
  else marksOpen.value = true
}
function addMark(m: Omit<DeliveryMark, 'id'>) {
  editor.addMark(m)
  show(t('editor.marks.added'))
}
function jumpTo(m: DeliveryMark) {
  marksOpen.value = false
  nextTick(() => canvas.value?.select(m.start, Math.max(m.end, m.start)))
}

// ----- release 2: read-only over the plan limit (R2-3), history (R2-9) -----
const plan = usePlanStore()
useUpgrade() // checks whether a paid plan is on sale for the read-only banner's Upgrade
onMounted(() => !plan.my && plan.load())
const historyOpen = ref(false)

// ----- feature 005: format for reading, dictation -----
const formatOpen = ref(false)
const format = useFormatTool(id)
const dictate = useEditorDictation({ scriptId: id, direction: () => direction.value, canvas, selection, placed })
const { dictation } = dictate
</script>

<template>
  <div class="script-page">
    <!-- loading / missing / error -->
    <!-- Loading: the real top row (back, tabs) with the status chip's shape, then the canvas and tools' shape. -->
    <SkeletonRegion v-if="editor.status === 'idle' || editor.status === 'loading'" data-testid="editor-skeleton">
      <ScriptEditorBar :script-id="id">
        <UiSkeleton h="29px" w="88px" r="14px" />
      </ScriptEditorBar>
      <EditorSkeleton />
    </SkeletonRegion>
    <UiEmptyState v-else-if="editor.status === 'missing'" icon="file" :title="t('editor.missingTitle')" :text="t('editor.missingText')">
      <UiButton to="/app/scripts">{{ t('library.backToScripts') }}</UiButton>
    </UiEmptyState>
    <UiBanner v-else-if="editor.status === 'error'" tone="error" class="script-page__err">
      {{ errorText(editor.loadError) }}
      <template #action><UiButton size="sm" tone="secondary" @click="editor.load(id)">{{ t('common.retry') }}</UiButton></template>
    </UiBanner>

    <!-- 6:72 / 6:73 -->
    <ConflictCompare
      v-else-if="inConflictView"
      v-model:busy="resolving"
      :mine="{ title: editor.title, body: editor.body }"
      :theirs="{ title: editor.serverCopy!.title, body: editor.serverCopy!.body }"
      @save-mine="saveMine"
      @use-theirs="useTheirs"
      @back="editor.reviewing = true"
    />

    <!-- 6:19 / 6:21 -->
    <template v-else>
      <ScriptEditorBar :script-id="id">
        <ScriptSaveChip :save-state="editor.saveState" :read-only="editor.readOnly" :label="statusLabel" @review="editor.reviewing = false" />
      </ScriptEditorBar>

      <ScriptReadOnlyBanner v-if="editor.readOnly" />

      <UiBanner v-if="editor.restoredDraft && editor.saveState !== 'conflict'" tone="info" class="script-page__restored">{{ t('editor.restored') }}</UiBanner>

      <div class="script-page__grid">
        <EditorCanvas
          ref="canvas"
          :title="editor.title"
          :body="editor.body"
          :marks="editor.marks"
          :direction="direction"
          :matches="matches"
          :active-match="active"
          :words="editor.words"
          :paragraphs="editor.paragraphs"
          :read-only="editor.readOnly"
          :pending="dictate.pending.value"
          @update:title="v => editor.setContent({ title: v })"
          @update:body="v => editor.setContent({ body: v })"
          @selection="r => ((selection = r), (placed = true))"
          @keys="onKeys"
          @add-mark="addMark"
          @remove-mark="editor.removeMark"
          @change-marks="editor.changeMarks"
          @set-block="b => editor.setBlockAt(b.sel, b.choice)"
          @add-verse="at => editor.addVerseAfter(at)"
        >
          <template #tools>
            <DictationControl
              v-model:lang="dictation.lang.value"
              :supported="dictate.supported.value"
              :read-only="editor.readOnly"
              :listening="dictation.listening.value"
              :finishing="dictation.finishing.value"
              :level="dictation.level.value"
              :has-text="!!dictation.text.value"
              :cloud="dictate.cloud.value"
              :lang-options="dictation.langOptions.value"
              @toggle="dictate.toggle"
              @confirm="dictate.confirm"
              @discard="dictate.discard"
            />
          </template>
        </EditorCanvas>
        <WritingTools
          ref="tools"
          v-model:query="query"
          :script-id="id"
          :minutes="minutes"
          :can-undo="editor.canUndo"
          :can-redo="editor.canRedo"
          :match-count="matches.length"
          :active-match="active"
          :marks-count="editor.marks.length"
          :has-selection="hasSelection"
          :read-only="editor.readOnly"
          :format-state="format.state.value"
          :format-hint="format.hint.value"
          :format-disabled="editor.words === 0"
          @format="formatOpen = true"
          @history="historyOpen = true"
          @marks="openMarks"
          @undo="editor.undo()"
          @redo="editor.redo()"
          @download="download"
          @next="go(1)"
          @prev="go(-1)"
        />
      </div>

      <!-- Phone action bar (6:21) -->
      <div class="script-page__phone-acts">
        <UiButton :to="`/app/scripts/${id}/rehearse`">{{ t('library.rehearse') }}</UiButton>
        <UiButton tone="secondary" :to="`/app/scripts/${id}/record`">{{ t('library.setupRecording') }}</UiButton>
      </div>

      <HistoryDrawer v-if="historyOpen && editor.script" :script-id="id" @close="historyOpen = false" />
      <FormatDrawer v-if="formatOpen && editor.script" :script-id="id" :direction="direction" @close="formatOpen = false" />

      <MarksDialog
        v-model:open="marksOpen"
        :body="editor.body"
        :marks="editor.marks"
        @remove="editor.removeMark"
        @jump="jumpTo"
      />
    </template>
  </div>
</template>
