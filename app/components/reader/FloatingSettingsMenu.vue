<script setup lang="ts">
/**
 * Feature 008, design S3 "Quick panel + more": the floating window's reading settings as a popover above the gear.
 * What changes mid-reading is one tap away at the top (window style, speed, font size, mirror, voice follow); the
 * set-once options (reading mode, text direction, countdown) are under "More", each opening its own list with a back
 * row. It stays inside the window (a Picture-in-Picture window can't show anything outside its edges) and scrolls when
 * the window is short. Esc steps back, then closes; a click outside closes it.
 */
import type { ReadingSettings, TextDirection } from '~/services/types'
import type { FloatMenuView } from '~/composables/useFloatingSession'
import type { FloatStyle } from '~/composables/useFloatingPrompter'
import { FONT_STEPS } from '~/utils/reader'
import { FLOAT_OPACITY_MIN } from '~/composables/useFloatingPrompter'

const props = defineProps<{
  settings: ReadingSettings
  windowStyle: FloatStyle
  scriptDirection: TextDirection
  /** The script's reading direction (the voice follow language list depends on it). */
  readingDirection: 'rtl' | 'ltr'
  /** Spec 011: the window's and the record bar's opacity, 30–100. */
  opacity: number
}>()
const view = defineModel<FloatMenuView>('view', { default: 'main' })
const emit = defineEmits<{
  update: [patch: Partial<ReadingSettings>]
  direction: [d: TextDirection]
  windowStyle: [s: FloatStyle]
  opacity: [v: number]
  close: []
}>()
const { t } = useI18n()
const sizes = FONT_STEPS
const voice = useVoicePreference()
const titleId = useId()

const constant = computed(() => props.settings.mode === 'constant')
const looks = computed(() => [
  { value: 'monitor' as const, label: t('reader.float.style.monitor') },
  { value: 'strip' as const, label: t('reader.float.style.strip') },
])

interface Choice<V> { value: V; label: string }
const modeChoices = computed<Choice<ReadingSettings['mode']>[]>(() => [
  { value: 'constant', label: t('reader.settings.constant') },
  { value: 'manual', label: t('reader.settings.manual') },
])
const dirChoices = computed<Choice<TextDirection>[]>(() => [
  { value: 'auto', label: t('reader.settings.dirAuto') },
  { value: 'rtl', label: t('reader.settings.dirRtl') },
  { value: 'ltr', label: t('reader.settings.dirLtr') },
])
const nf = new Intl.NumberFormat('en')
const countChoices = computed<Choice<ReadingSettings['countdownSec']>[]>(() => [
  { value: 0, label: t('reader.settings.none') },
  ...([3, 5, 10] as const).map(n => ({ value: n, label: t('reader.settings.seconds', { n: nf.format(n) }) })),
])

const more = computed(() => [
  { view: 'mode' as const, label: t('reader.settings.mode'), value: modeChoices.value.find(c => c.value === props.settings.mode)?.label ?? '' },
  { view: 'direction' as const, label: t('reader.settings.direction'), value: dirChoices.value.find(c => c.value === props.scriptDirection)?.label ?? '' },
  { view: 'countdown' as const, label: t('reader.settings.countdown'), value: countChoices.value.find(c => c.value === props.settings.countdownSec)?.label ?? '' },
])
const sub = computed(() => {
  switch (view.value) {
    case 'mode': return { title: t('reader.settings.mode'), choices: modeChoices.value as Choice<unknown>[], current: props.settings.mode as unknown }
    case 'direction': return { title: t('reader.settings.direction'), choices: dirChoices.value as Choice<unknown>[], current: props.scriptDirection as unknown }
    case 'countdown': return { title: t('reader.settings.countdown'), choices: countChoices.value as Choice<unknown>[], current: props.settings.countdownSec as unknown }
    default: return null
  }
})
function pick(v: unknown) {
  if (view.value === 'mode') emit('update', { mode: v as ReadingSettings['mode'] })
  else if (view.value === 'countdown') emit('update', { countdownSec: v as ReadingSettings['countdownSec'] })
  else if (view.value === 'direction') emit('direction', v as TextDirection)
  view.value = 'main'
}

const root = ref<HTMLElement>()
// Focus the first control when the menu or a sub-list opens, so the keyboard lands in it.
watch(view, () => nextTick(() => root.value?.querySelector<HTMLElement>('button')?.focus()))
onMounted(() => nextTick(() => root.value?.querySelector<HTMLElement>('button')?.focus()))

// A click elsewhere in the window closes the menu (the gear toggles it itself).
function onDocDown(e: PointerEvent) {
  const el = e.target as Element | null
  if (!el || root.value?.contains(el) || el.closest('[data-float-gear]')) return
  emit('close')
}
onMounted(() => root.value?.ownerDocument.addEventListener('pointerdown', onDocDown, true))
onBeforeUnmount(() => root.value?.ownerDocument.removeEventListener('pointerdown', onDocDown, true))
</script>

<template>
  <div ref="root" class="float-menu" role="dialog" :aria-labelledby="titleId" data-reader-panel>
    <h2 :id="titleId" class="sr-only">{{ t('reader.settings.title') }}</h2>

    <template v-if="view === 'main'">
      <div class="float-menu__quick">
        <div class="float-menu__looks" role="radiogroup" :aria-label="t('reader.float.style.title')">
          <button
            v-for="l in looks"
            :key="l.value"
            type="button"
            role="radio"
            class="float-menu__look"
            :class="{ 'is-on': windowStyle === l.value }"
            :aria-checked="windowStyle === l.value"
            @click="emit('windowStyle', l.value)"
          >
            <span class="float-menu__look-icon" :class="`is-${l.value}`" aria-hidden="true" />
            {{ l.label }}
          </button>
        </div>

        <div class="float-menu__row">
          <span>{{ t('reader.settings.fontSize') }}</span>
          <span class="float-menu__sizes" dir="ltr" role="radiogroup" :aria-label="t('reader.settings.fontSize')">
            <button
              v-for="z in sizes"
              :key="z"
              type="button"
              role="radio"
              class="float-menu__size"
              :class="{ 'is-on': settings.fontSize === z }"
              :aria-checked="settings.fontSize === z"
              @click="emit('update', { fontSize: z })"
            >{{ z }}</button>
          </span>
        </div>

        <label class="float-menu__row">
          <span>{{ t('reader.float.menu.opacity') }}</span>
          <span class="float-menu__opacity" dir="ltr">
            <input
              type="range"
              class="float-menu__range"
              :min="FLOAT_OPACITY_MIN"
              max="100"
              step="5"
              :value="opacity"
              :aria-label="t('reader.float.menu.opacity')"
              @input="emit('opacity', Number(($event.target as HTMLInputElement).value))"
            >
            <span class="float-menu__opacity-value">{{ opacity }}%</span>
          </span>
        </label>
        <div class="float-menu__toggles">
          <button
            type="button"
            role="switch"
            class="float-menu__toggle"
            :class="{ 'is-on': settings.mirror }"
            :aria-checked="settings.mirror"
            @click="emit('update', { mirror: !settings.mirror })"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18" /><path d="M8 7l-5 5 5 5" /><path d="M16 7l5 5-5 5" /></svg>
            {{ t('reader.float.menu.mirror') }}
          </button>
          <button
            v-if="voice.supported && constant"
            type="button"
            role="switch"
            class="float-menu__toggle"
            :class="{ 'is-on': voice.enabled.value }"
            :aria-checked="voice.enabled.value"
            @click="voice.enabled.value = !voice.enabled.value"
          >
            <UiGlyph name="mic" :size="16" />
            {{ t('reader.float.menu.voice') }}
          </button>
        </div>
      </div>

      <p class="float-menu__group">{{ t('reader.float.menu.more') }}</p>
      <button v-for="m in more" :key="m.view" type="button" class="float-menu__item" aria-haspopup="true" @click="view = m.view">
        <span>{{ m.label }}</span>
        <span class="float-menu__value">{{ m.value }}</span>
        <UiGlyph name="next" :size="14" />
      </button>
    </template>

    <template v-else-if="sub">
      <button type="button" class="float-menu__back" @click="view = 'main'">
        <UiGlyph name="prev" :size="14" />{{ sub.title }}
      </button>
      <div role="radiogroup" :aria-label="sub.title">
        <button
          v-for="c in sub.choices"
          :key="String(c.value)"
          type="button"
          role="radio"
          class="float-menu__item"
          :class="{ 'is-on': c.value === sub.current }"
          :aria-checked="c.value === sub.current"
          @click="pick(c.value)"
        >
          <span>{{ c.label }}</span>
          <UiGlyph v-if="c.value === sub.current" name="check" :size="14" class="float-menu__check" />
        </button>
      </div>
    </template>
  </div>
</template>
