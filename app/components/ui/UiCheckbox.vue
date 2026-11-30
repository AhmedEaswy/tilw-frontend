<script setup lang="ts">
/**
 * One checkbox with its label (and optional description). A real <input type="checkbox"> drawn over by a styled
 * box, so Space, forms, <label> clicks and screen readers behave natively. `indeterminate` shows a dash (e.g. a
 * "select all" with some rows chosen).
 */
import { computed, ref, useId } from 'vue'
import UiGlyph from './UiGlyph.vue'

const model = defineModel<boolean>({ default: false })
const props = withDefaults(
  defineProps<{
    label?: string
    description?: string
    indeterminate?: boolean
    disabled?: boolean
    error?: boolean | string
    size?: 'sm' | 'md'
    name?: string
    value?: string
    required?: boolean
    id?: string
  }>(),
  { label: undefined, description: undefined, error: false, size: 'md', name: undefined, value: undefined, id: undefined },
)
const emit = defineEmits<{ change: [checked: boolean] }>()

const uid = useId()
const inputId = computed(() => props.id ?? `${uid}-input`)
const descId = `${uid}-desc`
const errId = `${uid}-err`
const input = ref<HTMLInputElement>()
const invalid = computed(() => !!props.error)
const errorText = computed(() => (typeof props.error === 'string' && props.error ? props.error : ''))
const describedby = computed(() => [props.description ? descId : '', errorText.value ? errId : ''].filter(Boolean).join(' ') || undefined)

function onChange(e: Event) {
  const checked = (e.target as HTMLInputElement).checked
  model.value = checked
  emit('change', checked)
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="ui-checkbox" :class="[`ui-checkbox--${size}`, { 'is-invalid': invalid, 'is-disabled': disabled, 'is-checked': model, 'is-mixed': indeterminate }]">
    <span class="ui-checkbox__control">
      <input
        :id="inputId"
        ref="input"
        class="ui-checkbox__native"
        type="checkbox"
        :checked="model"
        :indeterminate="indeterminate"
        :disabled="disabled"
        :name="name"
        :value="value"
        :required="required"
        :aria-invalid="invalid ? 'true' : undefined"
        :aria-describedby="describedby"
        @change="onChange"
      >
      <span class="ui-checkbox__box" aria-hidden="true">
        <span v-if="indeterminate" class="ui-checkbox__dash" />
        <UiGlyph v-else-if="model" name="check" :size="size === 'sm' ? 14 : 16" />
      </span>
    </span>
    <span v-if="label || $slots.default || description" class="ui-checkbox__text">
      <label :for="inputId" class="ui-checkbox__label"><slot>{{ label }}</slot></label>
      <span v-if="description" :id="descId" class="ui-checkbox__desc">{{ description }}</span>
      <span v-if="errorText" :id="errId" class="ui-checkbox__error">{{ errorText }}</span>
    </span>
  </div>
</template>
