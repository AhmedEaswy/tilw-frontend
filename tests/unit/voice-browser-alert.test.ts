// @vitest-environment happy-dom
/** Voice features in a browser that can't recognise speech (Brave, Firefox): the Chrome / Edge / Safari alert. */
import { mount } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { computed, defineComponent, ref, watch, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import DictationControl from '~/components/editor/DictationControl.vue'
import VoiceFollowSetting from '~/components/reader/VoiceFollowSetting.vue'
import { useVoiceBrowserAlert } from '~/composables/useVoiceBrowserAlert'
import { uiGlobal } from './ui-mount'

let states: Record<string, Ref<unknown>>
function useState<T>(key: string, init: () => T): Ref<T> {
  states[key] ??= ref(init())
  return states[key] as Ref<T>
}
const alertOpen = () => (states['voice-browser-alert']?.value ?? false) as boolean

beforeEach(() => {
  states = {}
  for (const [k, v] of Object.entries({ ref, computed, watch, useI18n, useState, useVoiceBrowserAlert })) vi.stubGlobal(k, v)
})
afterEach(() => vi.unstubAllGlobals())

/** Renders the tooltip's content, so the mic inside it can be clicked. */
const UiTooltip = defineComponent({ setup: (_, { slots }) => () => slots.default?.({ describedby: 'tip' }) })

describe('dictation mic without speech recognition', () => {
  it('opens the browser alert on click', async () => {
    const w = mount(DictationControl, {
      props: { supported: false, listening: false, finishing: false, level: 0, hasText: false, cloud: false, langOptions: [], lang: 'ar-EG' },
      global: { ...uiGlobal(), stubs: { UiGlyph: true, UiSelect: true, LogoMotion: true, LevelMeter: true, UiTooltip } },
    })
    expect(alertOpen()).toBe(false)
    await w.get('[data-testid="dictate-mic"]').trigger('click')
    expect(alertOpen()).toBe(true)
  })
})

describe('voice follow setting', () => {
  const UiToggle = defineComponent({ name: 'UiToggle', props: ['modelValue', 'label', 'description'], emits: ['update:modelValue'], setup: () => () => null })
  const UiSelect = defineComponent({ name: 'UiSelect', props: ['modelValue', 'options', 'label', 'size'], setup: () => () => null })
  function mountSetting(pref: { supported: boolean; shown: boolean }) {
    const enabled = ref(true)
    vi.stubGlobal('useVoicePreference', () => ({ ...pref, enabled, choice: ref('auto'), autoLang: () => 'ar-EG', setLang: vi.fn() }))
    const w = mount(VoiceFollowSetting, { props: { direction: 'rtl' }, global: { ...uiGlobal(), stubs: { UiToggle, UiSelect } } })
    return { w, enabled }
  }

  it('stays listed on a computer without recognition; turning it on shows the alert and leaves it off', async () => {
    const { w, enabled } = mountSetting({ supported: false, shown: true })
    const toggle = w.findComponent({ name: 'UiToggle' })
    expect(toggle.exists()).toBe(true)
    expect(toggle.props('modelValue')).toBe(false)
    toggle.vm.$emit('update:modelValue', true)
    await w.vm.$nextTick()
    expect(alertOpen()).toBe(true)
    expect(enabled.value).toBe(true) // the saved preference is untouched
    expect(w.findComponent({ name: 'UiToggle' }).props('modelValue')).toBe(false)
    expect(w.findComponent({ name: 'UiSelect' }).exists()).toBe(false)
  })

  it('switches normally where recognition works, with Auto listed', async () => {
    const { w, enabled } = mountSetting({ supported: true, shown: true })
    w.findComponent({ name: 'UiToggle' }).vm.$emit('update:modelValue', false)
    await w.vm.$nextTick()
    expect(enabled.value).toBe(false)
    expect(alertOpen()).toBe(false)
    w.findComponent({ name: 'UiToggle' }).vm.$emit('update:modelValue', true)
    await w.vm.$nextTick()
    const options = w.findComponent({ name: 'UiSelect' }).props('options') as { value: string }[]
    expect(options.map(o => o.value)).toEqual(['auto', 'ar-EG', 'en-US'])
  })

  it('is hidden on phones and tablets', () => {
    const { w } = mountSetting({ supported: false, shown: false })
    expect(w.findComponent({ name: 'UiToggle' }).exists()).toBe(false)
  })
})

describe('script dictation', () => {
  it('shows the browser alert when recognition fails before any words (network, service-not-allowed)', async () => {
    const state = ref('idle')
    const show = vi.fn()
    const stubs = {
      onBeforeUnmount: () => {},
      usePlanStore: () => ({ limit: () => 60 }),
      useToast: () => ({ show }),
      useAiText: () => ({ errorCopy: () => ({ title: '', text: '' }) }),
      useDictation: () => ({ state, finalText: ref(''), liveText: ref(''), text: ref(''), start: vi.fn(), stop: vi.fn(), cancel: vi.fn(), setLang: vi.fn() }),
      useLiveTranscription: () => ({ state: ref('idle'), finalText: ref(''), liveText: ref(''), level: ref(0), start: vi.fn(), stop: vi.fn(), cancel: vi.fn() }),
      useMediaDevices: () => ({ stream: ref(null), start: vi.fn(), stop: vi.fn() }),
      useLevelMeter: () => ({ level: ref(0) }),
    }
    for (const [k, v] of Object.entries(stubs)) vi.stubGlobal(k, v)
    const { useScriptDictation } = await import('~/composables/useScriptDictation')
    const { createI18n } = await import('vue-i18n')
    const i18n = createI18n({ legacy: false, locale: 'en', messages: { en: {} }, missingWarn: false, fallbackWarn: false })
    mount(defineComponent({ setup: () => (useScriptDictation({ cloud: () => false, direction: () => 'rtl', readOnly: () => false }), () => null) }), { global: { plugins: [i18n] } })
    state.value = 'browser'
    await Promise.resolve()
    expect(alertOpen()).toBe(true)
    expect(show).not.toHaveBeenCalled()
  })
})
