<script setup lang="ts">
/** Toast stack fed by useToast(). Mounted once in app.vue. A toast may carry one action button (label + handler). */
const { toasts, dismiss, act } = useToast()
</script>

<template>
  <div class="ui-toasts" aria-live="polite">
    <TransitionGroup name="ui-toast">
      <div v-for="t in toasts" :key="t.id" class="ui-toast" :class="`ui-toast--${t.tone}`" role="status">
        <UiGlyph :name="t.tone === 'error' ? 'close' : 'check'" :size="18" />
        <span class="ui-toast__txt">{{ t.text }}</span>
        <button v-if="t.action" type="button" class="ui-toast__action" @click="act(t)">{{ t.action.label }}</button>
        <button type="button" class="ui-toast__close" :aria-label="$t('common.close')" @click="dismiss(t.id)">
          <UiGlyph name="close" :size="16" />
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>
