/**
 * Voice follow (specs/007-voice-follow): while a reader plays, the browser's own speech recognition moves it with the
 * speaker and marks the last word heard. On by default; the choice is saved on this device. When recognition stops
 * for good, the reader carries on at the set speed, so a take is never interrupted.
 */
import type { Ref } from 'vue'
import type { ReadingSettings } from '~/services/types'
import { DICTATION_LANGS, DICTATION_LANG_KEY, createRecognizer, dictationLang, joinSpeech, recognitionSupported, type DictationLang, type Recognizer } from '~/services/ai/recognition'
import type { ReaderEngine } from './useReaderEngine'

export const VOICE_FOLLOW_KEY = 'tilw:voicefollow'
/** Voice follow's language: 'auto' (from the script) or one of DICTATION_LANGS. */
export const VOICE_LANG_KEY = 'tilw:voicefollow:lang'
export type VoiceLang = 'auto' | DictationLang

function read(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    // Private mode: the choice lasts for this visit only.
  }
}

/** The saved switch and language, shared by the recording setup, the reading settings and the readers. */
export function useVoicePreference() {
  // Phones and tablets stay off until recording with recognition passes a test on them (a shared microphone can
  // stop recognition or spoil the take).
  const touch = import.meta.client && window.matchMedia('(pointer: coarse)').matches
  const supported = import.meta.client && recognitionSupported() && !touch
  /** The setting is listed on computers even without recognition, so turning it on can say which browsers work. */
  const shown = import.meta.client && !touch
  const stored = useState('voice-follow', () => ({
    on: import.meta.client ? read(VOICE_FOLLOW_KEY) !== 'off' : true,
    lang: import.meta.client ? read(VOICE_LANG_KEY) : null,
  }))
  const enabled = computed({
    get: () => stored.value.on,
    set: (on) => {
      stored.value = { ...stored.value, on }
      write(VOICE_FOLLOW_KEY, on ? 'on' : 'off')
    },
  })
  /** The chosen language, or 'auto' (the default). */
  const choice = computed<VoiceLang>(() => {
    const v = stored.value.lang
    return (DICTATION_LANGS as readonly string[]).includes(v ?? '') ? (v as DictationLang) : 'auto'
  })
  /** What 'auto' listens for: the script's language, from its direction (Arabic in dictation's saved dialect). */
  const autoLang = (direction: 'rtl' | 'ltr'): DictationLang => dictationLang(direction, read(DICTATION_LANG_KEY))
  function langFor(direction: 'rtl' | 'ltr'): DictationLang {
    return choice.value === 'auto' ? autoLang(direction) : choice.value
  }
  function setLang(lang: VoiceLang) {
    stored.value = { ...stored.value, lang }
    write(VOICE_LANG_KEY, lang)
  }
  return { supported, shown, enabled, stored, choice, autoLang, langFor, setLang }
}

export function useVoiceFollow(o: {
  units: Ref<Phrase[][]>
  direction: Ref<'rtl' | 'ltr'>
  settings: Ref<ReadingSettings>
  /** The reader is also shown in another window (feature 008, floating): a hidden tab keeps listening while it is open. */
  shownElsewhere?: Ref<boolean>
}) {
  const { t } = useI18n()
  const { show } = useToast()
  const preference = useVoicePreference()
  const browserAlert = useVoiceBrowserAlert()
  /** Recognition stopped for good during this run. */
  const failed = ref(false)
  const following = computed(() => preference.supported && preference.enabled.value && !failed.value && o.settings.value.mode === 'constant')
  /** Word position heard last, or null. */
  const said = ref<number | null>(null)
  /** Recognition is running for this reader now (the voice cue in the transport shows while it is). */
  const listening = ref(false)
  /** When speech was last heard (Date.now()), matched or not; 0 before any in this listening run. */
  const heardAt = ref(0)

  /** Call once with the engine that was given `following`. */
  function attach(engine: ReaderEngine) {
    let current: Recognizer | null = null
    const tabHidden = ref(false)
    const hidden = computed(() => tabHidden.value && !o.shownElsewhere?.value)

    function stop() {
      const r = current
      current = null
      listening.value = false
      r?.abort()
    }

    function start() {
      stop()
      const session = createVoiceSession(scriptTokens(o.units.value.flat().map(p => p.text)))
      const mine = createRecognizer({
        lang: preference.langFor(o.direction.value),
        onText: (finalText, liveText) => {
          if (current !== mine) return
          if (finalText || liveText) heardAt.value = Date.now()
          const cursor = Math.floor(engine.progress.value)
          const result = session.hear(joinSpeech(finalText, liveText), cursor)
          if (result.cursor === cursor) return
          said.value = result.cursor - 1
          engine.followTo(result.cursor)
        },
        onEnd: (problem) => {
          if (current !== mine || !problem) return
          current = null
          listening.value = false
          failed.value = true
          if (problem === 'browser') browserAlert.show()
          else show(t('reader.voice.stopped'), 'info', 5000)
        },
      })
      current = mine
      heardAt.value = 0
      listening.value = true
      mine.start()
    }

    watch(() => following.value && engine.playing.value && !hidden.value, on => (on ? start() : stop()))
    // A new language (chosen in the settings, or the script's direction changed) applies at once while listening.
    watch(() => preference.langFor(o.direction.value), () => {
      if (current) start()
    })
    // A new run tries listening again.
    watch(() => engine.playing.value, (playing) => {
      if (!playing) failed.value = false
    })
    // Moved some other way (keyboard, tap, phone): the mark no longer says where the speaker is.
    watch(() => engine.progress.value, (p) => {
      if (said.value !== null && Math.floor(p) !== said.value + 1) said.value = null
    }, { flush: 'sync' })
    useEventListener(document, 'visibilitychange', () => (tabHidden.value = document.hidden))
    onBeforeUnmount(stop)
  }

  return { following, said, listening, heardAt, attach }
}
