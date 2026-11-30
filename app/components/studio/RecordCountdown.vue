<script setup lang="ts">
/** Recording studio countdown (6:42 / 6:54): the stage masthead and the count over the script's first line. */
defineProps<{ title?: string; seconds: number; total: number; line: string; direction: 'rtl' | 'ltr' }>()
defineEmits<{ cancel: [] }>()
const { t } = useI18n()
</script>

<template>
  <div class="rec-page rec-page--countdown">
    <header class="rec-page__mast rec-page__mast--stage">
      <span class="rec-page__brand"><BrandSignature surface="stage" :width="143" /></span>
      <p class="rec-page__mast-title" dir="auto">{{ title }}</p>
    </header>
    <CountdownView
      :seconds="seconds"
      :total="total"
      :label="t('studio.startsIn')"
      :line="line"
      :direction="direction"
      @cancel="$emit('cancel')"
    />
  </div>
</template>
