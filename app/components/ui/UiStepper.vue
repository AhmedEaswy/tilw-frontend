<script setup lang="ts">
/** Figma "Stepper" (5:142): exact value with keyboard-compatible decrement and increment. */
const model = defineModel<number>({ required: true })
const props = withDefaults(defineProps<{ min: number; max: number; step?: number; label: string; format?: (v: number) => string }>(), { step: 1 })
const { t } = useI18n()

const clamp = (v: number) => Math.min(props.max, Math.max(props.min, v))
const dec = () => (model.value = clamp(model.value - props.step))
const inc = () => (model.value = clamp(model.value + props.step))
function onKey(e: KeyboardEvent) {
  if (e.key === 'ArrowUp') inc()
  else if (e.key === 'ArrowDown') dec()
  else if (e.key === 'Home') model.value = props.min
  else if (e.key === 'End') model.value = props.max
  else return
  e.preventDefault()
}
</script>

<template>
  <div class="ui-step" dir="ltr">
    <button type="button" class="ui-step__btn" :aria-label="t('common.decrease', { label })" :disabled="model <= min" @click="dec">−</button>
    <output
      class="ui-step__value"
      role="spinbutton"
      tabindex="0"
      :aria-label="label"
      :aria-valuenow="model"
      :aria-valuemin="min"
      :aria-valuemax="max"
      @keydown="onKey"
    >{{ format ? format(model) : model }}</output>
    <button type="button" class="ui-step__btn" :aria-label="t('common.increase', { label })" :disabled="model >= max" @click="inc">+</button>
  </div>
</template>
