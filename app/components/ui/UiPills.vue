<script setup lang="ts" generic="T extends string">
/** Filter pills (library: الكل / المثبتة / المؤرشفة, Figma 6:18 "Filter"). Selected pill is solid ink. */
const model = defineModel<T>({ required: true })
defineProps<{ options: { value: T; label: string }[]; label: string }>()
</script>

<template>
  <div class="ui-pills" role="tablist" :aria-label="label">
    <button
      v-for="o in options"
      :key="o.value"
      type="button"
      class="ui-pills__pill"
      role="tab"
      :aria-selected="o.value === model"
      @click="model = o.value"
    >
      {{ o.label }}
    </button>
  </div>
</template>
