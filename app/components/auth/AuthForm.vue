<script setup lang="ts">
/** Form column used by every auth screen: banner for form-level errors, fields, actions, footer. */
defineProps<{ error?: string }>()
const emit = defineEmits<{ submit: [] }>()
</script>

<template>
  <form class="auth-form" novalidate @submit.prevent="emit('submit')">
    <UiBanner v-if="error" tone="error">{{ error }}</UiBanner>
    <slot />
    <div v-if="$slots.alternative" class="auth-form__alt">
      <p class="auth-form__or"><span>{{ $t('auth.google.or') }}</span></p>
      <slot name="alternative" />
    </div>
    <div v-if="$slots.footer" class="auth-form__foot"><slot name="footer" /></div>
  </form>
</template>
