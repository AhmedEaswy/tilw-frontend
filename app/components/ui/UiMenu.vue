<script setup lang="ts">
/**
 * A menu button with a dropdown anchored to it (WAI-ARIA menu button): the trigger toggles a `role="menu"` list of
 * `menuitem`s. Opening focuses the first item; ↑/↓ move (wrapping), Home/End jump, Esc closes and returns focus to
 * the trigger, Tab or a click outside closes. It opens below and to the inline end of the trigger, and upward when
 * there isn't room below. A `trigger` slot replaces the icon with visible content (which then names the button).
 */
import type { GlyphName } from './UiGlyph.vue'

export interface UiMenuItem {
  key: string
  label: string
  icon?: GlyphName
  disabled?: boolean
  tone?: 'danger'
}

const props = withDefaults(defineProps<{
  items: UiMenuItem[]
  /** Accessible name of an icon-only trigger (unused with the `trigger` slot). */
  label: string
  icon?: GlyphName
  /** Class for the trigger button, so the host styles it. */
  triggerClass?: string
}>(), { icon: 'more', triggerClass: undefined })
const emit = defineEmits<{ select: [key: string] }>()

const id = useId()
const open = ref(false)
const up = ref(false)
const root = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const list = ref<HTMLElement>()

const enabled = () => [...(list.value?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])]
function focusAt(i: number) {
  const els = enabled()
  if (els.length) els[(i + els.length) % els.length]!.focus()
}

async function show(focus: 'first' | 'last' = 'first') {
  up.value = false
  open.value = true
  await nextTick()
  const r = list.value?.getBoundingClientRect()
  const t = trigger.value?.getBoundingClientRect()
  // Flip upward when the list would run past the bottom and there is more room above.
  if (r && t && r.bottom > window.innerHeight - 8 && t.top > window.innerHeight - t.bottom) up.value = true
  focusAt(focus === 'first' ? 0 : -1)
}
function hide(returnFocus = true) {
  if (!open.value) return
  open.value = false
  if (returnFocus) trigger.value?.focus()
}
const toggle = () => (open.value ? hide() : show())

function onTriggerKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault()
    void show(e.key === 'ArrowDown' ? 'first' : 'last')
  }
}
function onListKey(e: KeyboardEvent) {
  const els = enabled()
  const i = els.indexOf(document.activeElement as HTMLElement)
  switch (e.key) {
    case 'ArrowDown': e.preventDefault(); focusAt(i + 1); break
    case 'ArrowUp': e.preventDefault(); focusAt(i - 1); break
    case 'Home': e.preventDefault(); focusAt(0); break
    case 'End': e.preventDefault(); focusAt(-1); break
    case 'Escape': e.preventDefault(); e.stopPropagation(); hide(); break
    case 'Tab': hide(false); break
  }
}
function choose(item: UiMenuItem) {
  if (item.disabled) return
  hide()
  emit('select', item.key)
}

onClickOutside(root, () => hide(false))
// A scroll or resize would leave the list floating away from its row.
useEventListener('resize', () => hide(false))
</script>

<template>
  <span ref="root" class="ui-menu" :class="{ 'is-open': open }">
    <button
      :id="`${id}-btn`"
      ref="trigger"
      type="button"
      :class="triggerClass"
      :aria-label="$slots.trigger ? undefined : label"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? `${id}-menu` : undefined"
      @click="toggle"
      @keydown="onTriggerKey"
    >
      <slot name="trigger"><UiGlyph :name="icon" :size="20" /></slot>
    </button>
    <ul
      v-if="open"
      :id="`${id}-menu`"
      ref="list"
      class="ui-menu__list"
      :class="{ 'ui-menu__list--up': up }"
      role="menu"
      :aria-labelledby="`${id}-btn`"
      @keydown="onListKey"
    >
      <li v-for="item in items" :key="item.key" role="none">
        <button
          type="button"
          role="menuitem"
          tabindex="-1"
          class="ui-menu__item"
          :class="{ 'ui-menu__item--danger': item.tone === 'danger' }"
          :disabled="item.disabled"
          :data-key="item.key"
          @click="choose(item)"
        >
          <UiGlyph v-if="item.icon" :name="item.icon" :size="18" />
          <span>{{ item.label }}</span>
        </button>
      </li>
    </ul>
  </span>
</template>
