<script setup lang="ts" generic="V extends string | number, M extends boolean = false">
/**
 * A group of choices in a <fieldset>: radios (one value) or, with `multiple`, checkboxes (an array). Drawn as a
 * plain list (`variant="list"`, vertical or horizontal) or as selectable cards (`variant="cards"`, a responsive grid
 * with label, hint and icon). Native inputs, so arrows move between radios (in the reading direction), Space
 * toggles checkboxes and forms see the values. `selectAll` (multiple) adds a tri-state "select all".
 */
import { computed, ref, useId, type Ref } from 'vue'
import { useI18n } from 'vue-i18n'
import UiGlyph from './UiGlyph.vue'
import UiCheckbox from './UiCheckbox.vue'
import type { UiOption } from '~/utils/uiControls'

type Model = M extends true ? V[] : V | null

const model = defineModel<Model>()
const props = withDefaults(
  defineProps<{
    options: readonly UiOption<V>[]
    multiple?: M
    variant?: 'list' | 'cards'
    /** Visible group label (<legend>). */
    legend?: string
    /** aria-label when there is no visible legend. */
    label?: string
    /** Text under the legend. */
    hint?: string
    orientation?: 'vertical' | 'horizontal'
    /** Cards: minimum card width before the grid wraps (CSS length). */
    minCardWidth?: string
    selectAll?: boolean
    disabled?: boolean
    error?: boolean | string
    size?: 'sm' | 'md'
    name?: string
    required?: boolean
  }>(),
  {
    multiple: undefined,
    variant: 'list',
    legend: undefined,
    label: undefined,
    hint: undefined,
    orientation: 'vertical',
    minCardWidth: '200px',
    error: false,
    size: 'md',
    name: undefined,
  },
)
const emit = defineEmits<{ change: [value: Model] }>()
defineSlots<{ option?: (p: { option: UiOption<V>; checked: boolean }) => unknown }>()

const { t } = useI18n()
const uid = useId()
const groupName = computed(() => props.name ?? `${uid}-choice`)
const hintId = `${uid}-hint`
const errId = `${uid}-err`
const root = ref<HTMLFieldSetElement>()

// Generic props aren't boolean-cast by Vue: a bare `multiple` attribute arrives as ''.
const isMulti = computed(() => props.multiple !== undefined && props.multiple !== null && (props.multiple as unknown) !== false)
const raw = computed(() => model.value as unknown as V | V[] | null | undefined)
const values = computed<V[]>(() => {
  const v = raw.value
  if (isMulti.value) return Array.isArray(v) ? v : []
  return v === null || v === undefined || Array.isArray(v) ? [] : [v]
})
function setModel(v: V | V[] | null) {
  ;(model as unknown as Ref<unknown>).value = v
  emit('change', v as Model)
}

const invalid = computed(() => !!props.error)
const errorText = computed(() => (typeof props.error === 'string' && props.error ? props.error : ''))
const describedby = computed(() => [props.hint ? hintId : '', errorText.value ? errId : ''].filter(Boolean).join(' ') || undefined)
const enabled = computed(() => props.options.filter(o => !o.disabled))
const allChecked = computed(() => enabled.value.length > 0 && enabled.value.every(o => values.value.includes(o.value)))
const someChecked = computed(() => !allChecked.value && enabled.value.some(o => values.value.includes(o.value)))

const isChecked = (o: UiOption<V>) => values.value.includes(o.value)

/** Values in the options' order, then any values the options don't list (kept, never dropped). */
function ordered(set: Set<V>): V[] {
  const known = props.options.map(o => o.value)
  return [...known.filter(v => set.has(v)), ...[...set].filter(v => !known.includes(v))]
}

function onChange(o: UiOption<V>, e: Event) {
  const checked = (e.target as HTMLInputElement).checked
  if (!isMulti.value) {
    if (checked) setModel(o.value)
    return
  }
  const set = new Set(values.value)
  if (checked) set.add(o.value)
  else set.delete(o.value)
  setModel(ordered(set))
}

/** Select all / none of the enabled options; disabled ones keep their state. */
function toggleAll(on: boolean) {
  const set = new Set(values.value)
  for (const o of enabled.value) {
    if (on) set.add(o.value)
    else set.delete(o.value)
  }
  setModel(ordered(set))
}

defineExpose({ focus: () => root.value?.querySelector<HTMLInputElement>('input.ui-choice__native:checked:not(:disabled), input.ui-choice__native:not(:disabled)')?.focus() })
</script>

<template>
  <fieldset
    ref="root"
    class="ui-choice"
    :class="[`ui-choice--${variant}`, `ui-choice--${size}`, `ui-choice--${orientation}`, { 'is-invalid': invalid, 'is-disabled': disabled, 'is-multi': isMulti }]"
    :disabled="disabled"
    :aria-label="legend ? undefined : label"
    :aria-describedby="describedby"
    :aria-invalid="invalid ? 'true' : undefined"
    :aria-required="!isMulti && required ? 'true' : undefined"
  >
    <legend v-if="legend" class="ui-choice__legend">{{ legend }}</legend>
    <p v-if="hint" :id="hintId" class="ui-choice__hint">{{ hint }}</p>
    <UiCheckbox
      v-if="isMulti && selectAll"
      class="ui-choice__all"
      :model-value="allChecked"
      :indeterminate="someChecked"
      :label="t('ui.choice.selectAll')"
      :size="size"
      :disabled="disabled || !enabled.length"
      @update:model-value="toggleAll"
    />
    <div class="ui-choice__items" :style="variant === 'cards' ? { '--ui-card-min': minCardWidth } : undefined">
      <label
        v-for="o in options"
        :key="String(o.value)"
        class="ui-choice__item"
        :class="{ 'is-checked': isChecked(o), 'is-disabled': o.disabled }"
      >
        <input
          class="ui-choice__native"
          :type="isMulti ? 'checkbox' : 'radio'"
          :name="groupName"
          :value="String(o.value)"
          :checked="isChecked(o)"
          :disabled="disabled || o.disabled"
          :required="!isMulti && required"
          @change="onChange(o, $event)"
        >
        <span class="ui-choice__mark" :class="isMulti ? 'ui-choice__mark--box' : 'ui-choice__mark--dot'" aria-hidden="true">
          <UiGlyph v-if="isMulti && isChecked(o)" name="check" :size="size === 'sm' ? 12 : 14" />
        </span>
        <UiGlyph v-if="o.icon" :name="o.icon" :size="variant === 'cards' ? 24 : 18" class="ui-choice__icon" />
        <span class="ui-choice__body">
          <slot name="option" :option="o" :checked="isChecked(o)">
            <span class="ui-choice__label">{{ o.label }}</span>
            <span v-if="o.hint" class="ui-choice__option-hint">{{ o.hint }}</span>
          </slot>
        </span>
      </label>
    </div>
    <p v-if="errorText" :id="errId" class="ui-choice__error">{{ errorText }}</p>
  </fieldset>
</template>
