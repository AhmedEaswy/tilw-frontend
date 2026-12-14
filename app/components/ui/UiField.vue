<script setup lang="ts">
/**
 * Figma "Field" (5:159): idle, focus, invalid. Label above, optional hint, error message below
 * (invalid state is always paired with a message explaining how to fix it).
 */
const model = defineModel<string>({ default: '' })

const props = withDefaults(
  defineProps<{
    label: string
    type?: 'text' | 'email' | 'password' | 'search' | 'tel'
    name?: string
    placeholder?: string
    autocomplete?: string
    error?: string
    hint?: string
    required?: boolean
    disabled?: boolean
    readonly?: boolean
    ltr?: boolean
    maxlength?: number
    autofocus?: boolean
    icon?: 'field-mail' | 'field-lock'
  }>(),
  { type: 'text' },
)

const id = useId()
const reveal = ref(false)
const inputType = computed(() => (props.type === 'password' && reveal.value ? 'text' : props.type))
const isLtr = computed(() => props.ltr ?? (props.type === 'email' || props.type === 'password'))
const { t } = useI18n()
// A password field tells the logo watching it (LogoPeek) whether it is shown, focused and how long it is.
const focused = ref(false)
if (props.type === 'password') usePasswordPeekField(id, () => ({ shown: reveal.value, focused: focused.value, length: model.value.length }))

const input = ref<HTMLInputElement>()
onMounted(() => {
  if (props.autofocus) input.value?.focus()
})
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div class="ui-field" :class="{ 'is-invalid': !!error, 'is-disabled': disabled }">
    <div class="ui-field__top">
      <label :for="id" class="ui-field__label">{{ label }}</label>
      <slot name="aside" />
    </div>
    <div class="ui-field__box">
      <UiGlyph v-if="icon" :name="icon" :size="21" class="ui-field__icon" />
      <input
        :id="id"
        ref="input"
        v-model="model"
        class="ui-field__input"
        :type="inputType"
        :name="name"
        :placeholder="placeholder"
        :autocomplete="autocomplete"
        :required="required"
        :disabled="disabled"
        :readonly="readonly"
        :maxlength="maxlength"
        :dir="isLtr ? 'ltr' : model ? 'auto' : undefined"
        :aria-invalid="error ? 'true' : undefined"
        :aria-describedby="error ? `${id}-err` : hint ? `${id}-hint` : undefined"
        @focus="focused = true"
        @blur="focused = false"
      >
      <button
        v-if="type === 'password'"
        type="button"
        class="ui-field__reveal"
        :aria-pressed="reveal"
        @click="reveal = !reveal"
      >
        {{ reveal ? t('common.hide') : t('common.show') }}
      </button>
    </div>
    <p v-if="error" :id="`${id}-err`" class="ui-field__msg ui-field__msg--error" role="alert">{{ error }}</p>
    <p v-else-if="hint" :id="`${id}-hint`" class="ui-field__msg">{{ hint }}</p>
  </div>
</template>
