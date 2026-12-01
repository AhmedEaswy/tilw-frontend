/**
 * The prompter shared by the rehearsal and the recording studio: the reader store's script and settings, the reading
 * engine with voice follow attached, motion preference, and the reading keyboard map (Space, arrows, Esc, Up/Down).
 */
import type { Ref } from 'vue'
import type { ShortcutHandlers } from '~/composables/useShortcuts'

export function useStudioReader() {
  const reader = useReaderStore()
  const settings = computed(() => reader.settings)
  const direction = computed(() => reader.direction)
  const voice = useVoiceFollow({ units: computed(() => reader.units), direction, settings })
  const engine = useReaderEngine({ words: computed(() => reader.paragraphWords), phrases: computed(() => reader.units.flat().map(p => p.words)), pauses: computed(() => reader.pauses), settings, following: voice.following })
  voice.attach(engine)
  const reducedMotion = usePreferredReducedMotion()
  const smooth = computed(() => reducedMotion.value !== 'reduce')
  /** True when the script is loaded and has something to read. */
  const scriptReady = computed(() => reader.status === 'ready' && reader.paragraphs.length > 0)

  /** Space plays/pauses (or steps in manual mode), arrows move between paragraphs; the page adds Esc and the rest. */
  function useReadingKeys(extra: Pick<ShortcutHandlers, 'escape'> & Partial<Pick<ShortcutHandlers, 'faster' | 'slower'>>, enabled: Ref<boolean>) {
    useShortcuts(
      {
        toggle: () => {
          if (settings.value.mode === 'manual') engine.next()
          else engine.toggle()
        },
        next: () => engine.next(),
        prev: () => engine.prev(),
        ...extra,
      },
      { direction, enabled },
    )
  }

  return { reader, settings, direction, voice, engine, smooth, scriptReady, useReadingKeys }
}
