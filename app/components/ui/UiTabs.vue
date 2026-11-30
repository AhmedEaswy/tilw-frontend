<script setup lang="ts" generic="V extends string | number">
/**
 * Tabs (APG "tabs with automatic activation"): a tablist of buttons with roving focus, and one panel per tab.
 * ← / → follow the reading direction (↑ / ↓ when `vertical`), Home / End jump, disabled tabs are skipped; moving
 * focus selects the tab unless `manual` (then Enter / Space select).
 *
 * Panels: a named slot per tab value (`<template #general>…`), or the `#panel="{ tab }"` slot for all. A panel is
 * rendered the first time its tab is shown and then kept (v-show), so form state inside survives switching.
 * With `panels: false` only the tablist renders (e.g. tabs that drive a route or a filter): give each tab its own
 * content id through `controls` if it controls a region.
 */
import { computed, nextTick, ref, shallowReactive, useId, useSlots, watch } from 'vue'
import UiGlyph from './UiGlyph.vue'
import { rovingIndex, type UiTab } from '~/utils/uiControls'

const model = defineModel<V>({ required: true })
const props = withDefaults(
  defineProps<{
    tabs: readonly UiTab<V>[]
    /** aria-label of the tablist. */
    label: string
    variant?: 'line' | 'pills'
    size?: 'sm' | 'md'
    vertical?: boolean
    manual?: boolean
    panels?: boolean
    /** Stretch the tabs across the row. */
    stretch?: boolean
    /** id of an external region the tabs control (with `panels: false`). */
    controls?: string
  }>(),
  { variant: 'line', size: 'md', panels: true, controls: undefined },
)
const emit = defineEmits<{ change: [value: V] }>()
defineSlots<Record<string, (p: { tab: UiTab<V> }) => unknown>>()
const slots = useSlots()

const uid = useId()
const tabId = (i: number) => `${uid}-tab-${i}`
const panelId = (i: number) => `${uid}-panel-${i}`
const list = ref<HTMLElement>()
const selectedIndex = computed(() => props.tabs.findIndex(t => t.value === model.value))
const focusIndex = ref(Math.max(0, selectedIndex.value))
const visited = shallowReactive(new Set<V>([model.value]))
watch(model, (v) => {
  visited.add(v)
  focusIndex.value = Math.max(0, selectedIndex.value)
})

function select(i: number) {
  const tab = props.tabs[i]
  if (!tab || tab.disabled || tab.value === model.value) return
  model.value = tab.value
  emit('change', tab.value)
}

function onKey(e: KeyboardEvent) {
  if (props.manual && (e.key === 'Enter' || e.key === ' ')) {
    e.preventDefault()
    select(focusIndex.value)
    return
  }
  const rtl = getComputedStyle(e.currentTarget as Element).direction === 'rtl'
  const i = rovingIndex(props.tabs, focusIndex.value, e.key, rtl, props.vertical)
  if (i < 0) return
  e.preventDefault()
  focusIndex.value = i
  if (!props.manual) select(i)
  void nextTick(() => list.value?.querySelectorAll<HTMLElement>('[role="tab"]')[i]?.focus())
}

function panelSlot(tab: UiTab<V>) {
  return slots[String(tab.value)] ?? slots.panel
}

defineExpose({ focus: () => list.value?.querySelectorAll<HTMLElement>('[role="tab"]')[focusIndex.value]?.focus() })
</script>

<template>
  <div class="ui-tabs" :class="[`ui-tabs--${variant}`, `ui-tabs--${size}`, { 'ui-tabs--vertical': vertical, 'ui-tabs--stretch': stretch }]">
    <div
      ref="list"
      role="tablist"
      class="ui-tabs__list"
      :aria-label="label"
      :aria-orientation="vertical ? 'vertical' : undefined"
      @keydown="onKey"
    >
      <button
        v-for="(tab, i) in tabs"
        :id="tabId(i)"
        :key="String(tab.value)"
        type="button"
        role="tab"
        class="ui-tabs__tab"
        :aria-selected="i === selectedIndex ? 'true' : 'false'"
        :aria-controls="panels ? panelId(i) : controls"
        :aria-disabled="tab.disabled ? 'true' : undefined"
        :tabindex="i === focusIndex ? 0 : -1"
        @click="select(i)"
        @focus="focusIndex = i"
      >
        <UiGlyph v-if="tab.icon" :name="tab.icon" :size="size === 'sm' ? 16 : 18" />
        <span class="ui-tabs__label">{{ tab.label }}</span>
        <span v-if="tab.badge !== undefined && tab.badge !== ''" class="ui-tabs__badge">{{ tab.badge }}</span>
      </button>
    </div>
    <template v-if="panels">
      <template v-for="(tab, i) in tabs" :key="String(tab.value)">
        <div
          v-if="visited.has(tab.value)"
          v-show="i === selectedIndex"
          :id="panelId(i)"
          role="tabpanel"
          class="ui-tabs__panel"
          :aria-labelledby="tabId(i)"
          tabindex="0"
        >
          <component :is="panelSlot(tab)" v-if="panelSlot(tab)" :tab="tab" />
        </div>
      </template>
    </template>
  </div>
</template>
