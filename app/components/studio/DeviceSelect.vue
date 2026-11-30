<script setup lang="ts">
/**
 * Device row from 6:39 "الأجهزة": glyph and name at the start, the chosen device and a chevron at the end.
 * A native <select> sits over the row so keyboard, screen readers and phones get the platform picker.
 */
import type { GlyphName } from '~/components/ui/UiGlyph.vue'

const model = defineModel<string>({ required: true })
const props = defineProps<{ label: string; icon: GlyphName; devices: MediaDeviceInfo[]; fallback: string }>()
const id = useId()
const current = computed(() => {
  const d = props.devices.find(x => x.deviceId === model.value) ?? props.devices[0]
  return d?.label || props.fallback
})
</script>

<template>
  <div class="device-select">
    <label :for="id" class="device-select__name"><UiGlyph :name="icon" :size="18" />{{ label }}</label>
    <span class="device-select__current" aria-hidden="true"><span class="device-select__text">{{ current }}</span><UiGlyph name="down" :size="15" /></span>
    <select :id="id" class="device-select__select" v-model="model" :disabled="devices.length < 2">
      <option v-for="(d, i) in devices" :key="d.deviceId || i" :value="d.deviceId">{{ d.label || `${fallback} ${i + 1}` }}</option>
    </select>
  </div>
</template>
