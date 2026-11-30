<script setup lang="ts">
/**
 * Full-stage countdown from "Camera · countdown" (6:42, phone 6:43): label, cue ring with the seconds
 * left, one bar per second (lit = still to come), the first line to be read, and "إلغاء".
 * Rehearsal shows it under its own header (the reader layout stays); the recording studio reuses it.
 */
const props = defineProps<{
  seconds: number
  total: number
  label: string
  line: string
  direction: 'rtl' | 'ltr'
}>()
const emit = defineEmits<{ cancel: [] }>()
const { t } = useI18n()

const bars = computed(() => Array.from({ length: props.total }, (_, i) => i < props.seconds))
const preview = computed(() => {
  const first = props.line.split(/(?<=[.!؟?،,:])\s+/)[0] ?? props.line
  return first.length > 90 ? `${first.slice(0, 89)}…` : first
})

const cancelBtn = ref<HTMLButtonElement>()
onMounted(() => cancelBtn.value?.focus())
</script>

<template>
  <section class="countdown-view" role="status" :aria-label="`${label} ${seconds}`">
    <p class="countdown-view__label">{{ label }}</p>
    <div class="countdown-view__ring" aria-hidden="true">
      <span class="countdown-view__inset" />
      <span class="countdown-view__num">{{ seconds }}</span>
    </div>
    <div class="countdown-view__bars" aria-hidden="true">
      <i v-for="(on, i) in bars" :key="i" :class="{ 'is-on': on }" />
    </div>
    <p class="countdown-view__line" :dir="direction">{{ preview }}</p>
    <button ref="cancelBtn" type="button" class="countdown-view__cancel" @click="emit('cancel')">{{ t('reader.cancelCountdown') }}</button>
  </section>
</template>
