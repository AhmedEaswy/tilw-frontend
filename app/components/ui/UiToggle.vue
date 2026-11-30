<script setup lang="ts">
/**
 * A labelled on/off setting: <input type="checkbox" role="switch"> drawn as a switch, with a visible label,
 * optional description, disabled and `busy` (while a save is in flight: aria-busy, and clicks are ignored).
 * The switch sits at the inline end by default (settings rows); `labelPosition="end"` puts it first.
 * `hideLabel` keeps the label for screen readers only (e.g. a switch in a table cell).
 *
 * (UiSwitch is the older bare switch used by the studio; prefer this one for forms and admin screens.)
 */
import { computed, ref, useId } from 'vue'

const model = defineModel<boolean>({ default: false })
const props = withDefaults(
  defineProps<{
    label: string
    description?: string
    disabled?: boolean
    busy?: boolean
    size?: 'sm' | 'md'
    labelPosition?: 'start' | 'end'
    hideLabel?: boolean
    name?: string
    id?: string
  }>(),
  { description: undefined, size: 'md', labelPosition: 'start', name: undefined, id: undefined },
)
const emit = defineEmits<{ change: [on: boolean] }>()

const uid = useId()
const inputId = computed(() => props.id ?? `${uid}-input`)
const descId = `${uid}-desc`
const input = ref<HTMLInputElement>()

function onChange(e: Event) {
  const el = e.target as HTMLInputElement
  if (props.busy) {
    el.checked = model.value
    return
  }
  model.value = el.checked
  emit('change', el.checked)
}

defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div
    class="ui-toggle"
    :class="[`ui-toggle--${size}`, `ui-toggle--label-${labelPosition}`, { 'is-on': model, 'is-disabled': disabled, 'is-busy': busy, 'ui-toggle--hide-label': hideLabel }]"
  >
    <span class="ui-toggle__text" :class="{ 'sr-only': hideLabel }">
      <label :for="inputId" class="ui-toggle__label">{{ label }}</label>
      <span v-if="description" :id="descId" class="ui-toggle__desc">{{ description }}</span>
    </span>
    <span class="ui-toggle__control">
      <input
        :id="inputId"
        ref="input"
        class="ui-toggle__native"
        type="checkbox"
        role="switch"
        :checked="model"
        :disabled="disabled"
        :name="name"
        :aria-checked="model ? 'true' : 'false'"
        :aria-busy="busy ? 'true' : undefined"
        :aria-describedby="description ? descId : undefined"
        @change="onChange"
      >
      <span class="ui-toggle__track" aria-hidden="true"><span class="ui-toggle__thumb" /></span>
    </span>
  </div>
</template>
