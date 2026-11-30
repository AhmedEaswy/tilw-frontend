<script setup lang="ts">
/** Toast stack fed by useToast(). Mounted once in app.vue. */
const { toasts, dismiss } = useToast()
</script>

<template>
  <div class="ui-toasts" aria-live="polite">
    <TransitionGroup name="ui-toast">
      <div v-for="t in toasts" :key="t.id" class="ui-toast" :class="`ui-toast--${t.tone}`" role="status">
        <UiGlyph :name="t.tone === 'error' ? 'close' : 'check'" :size="18" />
        <span class="ui-toast__txt">{{ t.text }}</span>
        <button type="button" class="ui-toast__close" :aria-label="$t('common.close')" @click="dismiss(t.id)">
          <UiGlyph name="close" :size="16" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
