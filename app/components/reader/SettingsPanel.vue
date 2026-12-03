<script setup lang="ts">
/**
 * Reading settings, docked beside the script on desktop (6:28 constant, 6:29 manual) and a sheet on phones
 * (6:33, 6:34). "خيارات إضافية" swaps in the more-controls view (6:30, 6:35, 6:107).
 * Every change applies at once; the page saves it to the account (G15). Direction saves to the script.
 */
import type { ReadingSettings, TextDirection } from '~/services/types'
import { FONT_PX, FONT_STEPS, LINE_PX, LINE_STEPS } from '~/utils/reader'

const props = withDefaults(
  defineProps<{ settings: ReadingSettings; direction?: TextDirection; uiDirection: 'rtl' | 'ltr'; showDirection?: boolean; voiceDirection?: 'rtl' | 'ltr' }>(),
  { direction: 'auto', showDirection: true, voiceDirection: undefined },
)
const emit = defineEmits<{ update: [patch: Partial<ReadingSettings>]; direction: [d: TextDirection]; close: [] }>()
const view = defineModel<'main' | 'more'>('view', { default: 'main' })

const { t } = useI18n()
const titleId = useId()
const nf = computed(() => new Intl.NumberFormat('en'))

const mode = computed({ get: () => props.settings.mode, set: v => emit('update', { mode: v }) })
const wpm = computed({ get: () => props.settings.wpm, set: v => emit('update', { wpm: clampWpm(v) }) })
const fontIdx = computed({
  get: () => FONT_STEPS.indexOf(props.settings.fontSize),
  set: i => emit('update', { fontSize: FONT_STEPS[i]! }),
})
const lineIdx = computed({
  get: () => LINE_STEPS.indexOf(props.settings.lineWidth),
  set: i => emit('update', { lineWidth: LINE_STEPS[i]! }),
})
const mirror = computed({ get: () => props.settings.mirror, set: v => emit('update', { mirror: v }) })
const countdown = computed({ get: () => props.settings.countdownSec, set: v => emit('update', { countdownSec: v }) })
const dir = computed({ get: () => props.direction, set: v => emit('direction', v) })

const modeOptions = computed(() => [
  { value: 'constant' as const, label: t('reader.settings.constant') },
  { value: 'manual' as const, label: t('reader.settings.manual') },
])
const dirOptions = computed(() => [
  { value: 'auto' as const, label: t('reader.settings.dirAuto') },
  { value: 'rtl' as const, label: t('reader.settings.dirRtl') },
  { value: 'ltr' as const, label: t('reader.settings.dirLtr') },
])
const countdownOptions = computed(() => [
  { value: 0 as const, label: t('reader.settings.none') },
  ...([3, 5, 10] as const).map(n => ({ value: n, label: t('reader.settings.seconds', { n: nf.value.format(n) }) })),
])

const pct = computed(() => ((props.settings.wpm - WPM_MIN) / (WPM_MAX - WPM_MIN)) * 100)
const trackStyle = computed(() => {
  const to = props.uiDirection === 'rtl' ? 'left' : 'right'
  return {
    background: `linear-gradient(to ${to}, var(--tilw-action-primary) ${pct.value}%, var(--tilw-border-strong) ${pct.value}%)`,
  }
})

const doneBtn = ref<{ $el: HTMLElement }>()
const firstMore = ref<HTMLElement>()
watch(view, v => nextTick(() => (v === 'more' ? firstMore.value?.focus() : undefined)))
defineExpose({ focus: () => doneBtn.value?.$el.focus() })
</script>

<template>
  <aside class="settings-panel" role="dialog" :aria-labelledby="titleId" data-reader-panel>
    <header class="settings-panel__head">
      <h2 :id="titleId" class="settings-panel__title">{{ t('reader.settings.title') }}</h2>
      <UiButton ref="doneBtn" tone="secondary" class="settings-panel__done" @click="emit('close')">{{ t('reader.settings.done') }}</UiButton>
    </header>

    <div class="settings-panel__scroll">
      <template v-if="view === 'main'">
        <h3 class="settings-panel__h3">{{ t('reader.settings.mode') }}</h3>
        <UiSegmented v-model="mode" class="settings-panel__seg settings-panel__seg--tall" :options="modeOptions" :label="t('reader.settings.mode')" />

        <template v-if="settings.mode === 'constant'">
          <div class="settings-panel__field">
            <span>{{ t('reader.settings.wpm') }}</span>
            <UiStepper v-model="wpm" :min="WPM_MIN" :max="WPM_MAX" :step="WPM_STEP" :label="t('reader.settings.wpm')" />
          </div>
          <input
            v-model.number="wpm"
            class="settings-panel__range"
            type="range"
            :min="WPM_MIN"
            :max="WPM_MAX"
            :step="WPM_STEP"
            :aria-label="t('reader.settings.speed')"
            :style="trackStyle"
          >
          <VoiceFollowSetting v-if="voiceDirection" :direction="voiceDirection" speed-note />
        </template>

        <hr class="settings-panel__rule">
        <h3 class="settings-panel__h3">{{ t('reader.settings.shape') }}</h3>
        <div class="settings-panel__field">
          <span>{{ t('reader.settings.fontSize') }}</span>
          <UiStepper v-model="fontIdx" :min="0" :max="FONT_STEPS.length - 1" :label="t('reader.settings.fontSize')" :format="i => String(FONT_PX[FONT_STEPS[i]!])" />
        </div>
        <div class="settings-panel__field">
          <span :id="`${titleId}-mirror`" class="settings-panel__mirror">{{ t('reader.settings.mirror') }}<LogoMotion motion="glass" layout="signature" :width="132" :autoplay="false" :play-key="mirror ? 'on' : 'off'" /></span>
          <UiSwitch v-model="mirror" :label="t('reader.settings.mirror')" />
        </div>

        <hr class="settings-panel__rule">
        <button type="button" class="settings-panel__more" @click="view = 'more'">
          <span>{{ t('reader.settings.more') }}</span>
          <UiGlyph name="arr" :size="20" />
        </button>
        <p class="settings-panel__hint">{{ t('reader.settings.moreHint') }}</p>
      </template>

      <template v-else>
        <button ref="firstMore" type="button" class="settings-panel__back" @click="view = 'main'">{{ t('reader.settings.backToSettings') }}</button>
        <h3 class="settings-panel__h3">{{ t('reader.settings.textWidth') }}</h3>
        <div class="settings-panel__field">
          <span>{{ t('reader.settings.lineWidth') }}</span>
          <UiStepper v-model="lineIdx" :min="0" :max="LINE_STEPS.length - 1" :label="t('reader.settings.lineWidth')" :format="i => String(LINE_PX[LINE_STEPS[i]!])" />
        </div>
        <hr class="settings-panel__rule">
        <template v-if="showDirection">
          <h3 class="settings-panel__h3">{{ t('reader.settings.direction') }}</h3>
          <UiSegmented v-model="dir" class="settings-panel__seg" :options="dirOptions" :label="t('reader.settings.direction')" />
        </template>
        <h3 class="settings-panel__h3">{{ t('reader.settings.countdown') }}</h3>
        <UiSegmented v-model="countdown" class="settings-panel__seg" :options="countdownOptions" :label="t('reader.settings.countdown')" />
        <hr class="settings-panel__rule">
        <h3 class="settings-panel__h3">{{ t('reader.settings.shortcuts') }}</h3>
        <dl class="settings-panel__keys">
          <div><dt>{{ t('reader.settings.space') }}</dt><dd>{{ t('reader.settings.spaceDo') }}</dd></div>
          <div><dt class="settings-panel__lat">Esc</dt><dd>{{ t('reader.settings.escDo') }}</dd></div>
          <div><dt>{{ t('reader.settings.arrows') }}</dt><dd>{{ t('reader.settings.arrowsDo') }}</dd></div>
        </dl>
      </template>
    </div>
  </aside>
</template>
