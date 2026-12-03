<script setup lang="ts">
/**
 * Which model formats: the provider's default, one of the suggested models, or a typed name.
 * The value is null for the default and '' while a custom name is still empty.
 */
import { AI_RULES, type ModelChoices } from '~/services/types'
import { modelNameOk } from '~/utils/modelName'

const model = defineModel<string | null>({ required: true })
const props = defineProps<{ choices: ModelChoices; id?: string; ariaLabelledby?: string; disabled?: boolean; size?: 'sm' | 'md' }>()

const { t } = useI18n()
// The space keeps it from matching any model name.
const CUSTOM = ' custom'
const unlisted = (m: string | null) => m !== null && !props.choices.options.includes(m)
/** The person asked to type a name (also on while the saved model isn't one of the suggestions). */
const typing = ref(unlisted(model.value))
watch([model, () => props.choices.provider], ([m], [, before]) => {
  if (before !== props.choices.provider) typing.value = unlisted(m)
  else if (m === null) typing.value = false
  else if (unlisted(m)) typing.value = true
})

const options = computed(() => [
  { value: '', label: t('ai.model.default', { model: props.choices.default }) },
  ...props.choices.options.filter(o => o !== props.choices.default).map(o => ({ value: o, label: o })),
  { value: CUSTOM, label: t('ai.model.custom') },
])
const choice = computed({
  get: () => (typing.value ? CUSTOM : model.value === null || model.value === props.choices.default ? '' : model.value),
  set: (v: string | null) => {
    typing.value = v === CUSTOM
    model.value = v === CUSTOM ? '' : v || null
  },
})
const name = computed({ get: () => model.value ?? '', set: (v: string) => (model.value = v.trim()) })
const invalid = computed(() => (name.value && !modelNameOk(name.value) ? t('ai.model.invalid') : ''))
</script>

<template>
  <div class="model-picker" data-testid="model-picker">
    <UiSelect :id="id" v-model="choice" :options="options" :aria-labelledby="ariaLabelledby" :disabled="disabled" :size="size" />
    <UiField
      v-if="typing"
      v-model="name"
      ltr
      name="ai-model"
      autocomplete="off"
      :label="t('ai.model.name')"
      :placeholder="choices.default"
      :hint="t('ai.model.hint')"
      :error="invalid"
      :maxlength="AI_RULES.modelMax"
      :disabled="disabled"
    />
  </div>
</template>
