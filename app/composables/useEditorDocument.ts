/**
 * The script editor's document (6:19 / 6:21, conflict 6:72 → 6:73): loads the script, saves before leaving (the local
 * draft covers anything still pending), resolves a save conflict, and the derived reading direction, reading time and
 * save-status label. Keyboard: Ctrl/Cmd+Z undo, Shift+Z or Y redo, S save, F search.
 */
import type { Ref } from 'vue'

export type EditorKeyAction = 'undo' | 'redo' | 'save' | 'search'

/** The editor action for a key press, or null (pure). */
export function editorKeyAction(e: Pick<KeyboardEvent, 'key' | 'ctrlKey' | 'metaKey' | 'shiftKey'>): EditorKeyAction | null {
  if (!e.ctrlKey && !e.metaKey) return null
  const k = e.key.toLowerCase()
  if (k === 'z' && !e.shiftKey) return 'undo'
  if ((k === 'z' && e.shiftKey) || k === 'y') return 'redo'
  if (k === 's') return 'save'
  if (k === 'f') return 'search'
  return null
}

export function useEditorDocument(id: Ref<string>, opts: { openSearch: () => void }) {
  const { t } = useI18n()
  const editor = useEditorStore()
  const auth = useAuthStore()
  const errorText = useErrorText()
  const { show } = useToast()

  onMounted(() => editor.load(id.value))
  watch(id, v => editor.load(v))

  // Save before leaving; the local draft covers anything still pending.
  onBeforeRouteLeave(() => {
    if (editor.dirty && editor.saveState !== 'conflict') void editor.save()
  })
  function beforeUnload(e: BeforeUnloadEvent) {
    if (editor.saveState === 'saving' || editor.saveState === 'unsaved') {
      void editor.save()
      e.preventDefault()
    }
  }
  onMounted(() => window.addEventListener('beforeunload', beforeUnload))
  onBeforeUnmount(() => {
    window.removeEventListener('beforeunload', beforeUnload)
    editor.reset()
  })

  const direction = computed<'rtl' | 'ltr'>(() => {
    const d = editor.script?.direction ?? 'auto'
    return d === 'auto' ? detectDirection(editor.body || editor.title || 'ا') : d
  })
  const minutes = computed(() => estimateMinutes(editor.words, auth.user?.reading.wpm ?? 120))
  const statusLabel = computed(() => (editor.readOnly ? t('limits.readOnlyChip') : t(`editor.status.${editor.saveState}`)))

  function onKeys(e: KeyboardEvent) {
    const action = editorKeyAction(e)
    if (!action) return
    e.preventDefault()
    if (action === 'undo') editor.undo()
    else if (action === 'redo') editor.redo()
    else if (action === 'save') void editor.save()
    else opts.openSearch()
  }

  function download() {
    downloadText(editor.title || t('library.editor'), editor.body)
    show(t('library.downloaded'))
  }

  // ----- conflict (6:72 / 6:73) -----
  const resolving = ref(false)
  const inConflictView = computed(() => editor.saveState === 'conflict' && !!editor.serverCopy && !editor.reviewing)
  async function saveMine() {
    resolving.value = true
    try {
      const created = await editor.saveMineAsNew(copyTitle(editor.title.trim() || editor.serverCopy!.title, title => t('editor.conflict.copyTitle', { title })))
      if (created) show(t('editor.conflict.savedAsNew', { title: created.title }))
    } catch (e) {
      show(errorText(e), 'error')
    } finally {
      resolving.value = false
    }
  }
  function useTheirs() {
    editor.acceptServerCopy()
    show(t('editor.conflict.usedTheirs'))
  }

  return { editor, direction, minutes, statusLabel, onKeys, download, resolving, inConflictView, saveMine, useTheirs }
}
