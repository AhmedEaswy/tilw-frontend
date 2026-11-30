/**
 * Feature 005 (gaps G-A7): dictation in the script editor. Pending words show gray in the canvas, placed where the
 * cursor was when talking started (or at the end when it was never placed), until Enter confirms or Esc discards.
 * With speech to text on the plan the provider writes the words (credits); otherwise, or when the browser can't record,
 * its own speech recognition does (G-A5).
 */
import type { Ref } from 'vue'
import { recognitionSupported } from '~/services/ai/recognition'
import { placeSpoken } from '~/utils/dictation'

interface Range { start: number; end: number }

/** True when a key press should confirm or discard dictation from where it happened (pure). */
export function isDictationKeyTarget(
  e: Pick<KeyboardEvent, 'isComposing' | 'ctrlKey' | 'metaKey' | 'altKey' | 'shiftKey'>,
  target: { closest?: (s: string) => unknown } | null,
  isBody: boolean,
): boolean {
  if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return false
  return isBody || !!target?.closest?.('[data-dictation-enter]')
}

export function useEditorDictation(o: {
  scriptId: Ref<string>
  direction: () => 'rtl' | 'ltr'
  canvas: Ref<{ select: (s: number, e: number) => void; focus: () => void } | undefined>
  selection: Ref<Range>
  /** False until the person has put the cursor somewhere: dictation then goes at the end. */
  placed: Ref<boolean>
}) {
  const editor = useEditorStore()
  const plan = usePlanStore()

  const canRecognise = ref(false)
  const canRecord = ref(false)
  onMounted(() => {
    canRecognise.value = recognitionSupported()
    canRecord.value = typeof MediaRecorder !== 'undefined' && !!navigator.mediaDevices?.getUserMedia
  })
  const cloud = computed(() => plan.cloudSpeech && canRecord.value)
  const supported = computed(() => cloud.value || canRecognise.value)
  const dictation = useScriptDictation({ cloud: () => cloud.value, direction: o.direction, readOnly: () => editor.readOnly })

  /** Where the words will go, fixed when talking starts. */
  const anchor = ref<Range>({ start: 0, end: 0 })
  const pending = computed(() => {
    if (!dictation.active.value) return null
    const at = placeSpoken(editor.body, anchor.value, dictation.text.value)
    return { start: at.start, end: dictation.text.value ? at.end : at.start, text: at.insert }
  })
  function toggle() {
    if (!dictation.active.value) {
      const end = editor.body.length
      anchor.value = o.placed.value ? { ...o.selection.value } : { start: end, end }
    }
    dictation.toggle()
    // Enter and Esc work from the text.
    nextTick(() => o.canvas.value?.focus())
  }
  const confirming = ref(false)
  async function confirm() {
    if (confirming.value) return
    confirming.value = true
    const scriptId = o.scriptId.value
    try {
      const words = await dictation.take()
      if (!words.trim() || editor.readOnly || o.scriptId.value !== scriptId) return
      const at = placeSpoken(editor.body, anchor.value, words)
      editor.setContent({ body: at.body })
      nextTick(() => o.canvas.value?.select(at.caret, at.caret))
    } finally {
      confirming.value = false
    }
  }
  function discard() {
    dictation.discard()
    nextTick(() => o.canvas.value?.focus())
  }
  /** Enter confirms and Esc discards, from the text or the microphone (other controls keep their own keys). */
  function onKey(e: KeyboardEvent) {
    if (!dictation.active.value) return
    const el = e.target as HTMLElement
    if (!isDictationKeyTarget(e, el, el === document.body)) return
    if (e.key === 'Enter') void confirm()
    else if (e.key === 'Escape') discard()
    else return
    e.preventDefault()
    e.stopPropagation()
  }
  onMounted(() => window.addEventListener('keydown', onKey, true))
  onBeforeUnmount(() => window.removeEventListener('keydown', onKey, true))
  watch(o.scriptId, () => {
    dictation.discard()
    o.placed.value = false
  })

  return { dictation, cloud, supported, pending, toggle, confirm, discard }
}
