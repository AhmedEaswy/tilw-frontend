<script setup lang="ts" generic="T extends string | number">
/** Figma "Reading mode" (5:119): two or more mutually exclusive options on a quiet track. */
const model = defineModel<T>({ required: true })
defineProps<{ options: { value: T; label: string }[]; label: string }>()

function onKey(e: KeyboardEvent, options: { value: T }[]) {
  const i = options.findIndex(o => o.value === model.value)
  const rtl = getComputedStyle(e.currentTarget as Element).direction === 'rtl'
  const fwd = rtl ? 'ArrowLeft' : 'ArrowRight'
  const back = rtl ? 'ArrowRight' : 'ArrowLeft'
  if (e.key === fwd) model.value = options[(i + 1) % options.length]!.value
  else if (e.key === back) model.value = options[(i - 1 + options.length) % options.length]!.value
  else return
  e.preventDefault()
}
</script>

<template>
  <div class="ui-seg" role="radiogroup" :aria-label="label" @keydown="onKey($event, options)">
    <button
      v-for="o in options"
      :key="String(o.value)"
      type="button"
      class="ui-seg__option"
      role="radio"
      :aria-checked="o.value === model"
      :tabindex="o.value === model ? 0 : -1"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
