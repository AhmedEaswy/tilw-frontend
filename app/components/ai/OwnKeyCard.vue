<script setup lang="ts">
/**
 * Feature 005, US4 (A6 key states: saved in `296:380`, locked / refused / empty in `296:532`): the person's own text
 * key. The key text lives only in this form's field until it is sent; the field is cleared after saving and the key is
 * never shown again, only the provider and its last four characters (SC-003). Own keys never cover speech.
 */
import { AI_RULES, isPortError, type AiProvider } from '~/services/types'
import { PROVIDER_NAMES } from '~/components/brand/ProviderMark.vue'
import { modelNameOk } from '~/utils/modelName'

const { t, locale } = useI18n()
const ai = useAiStore()
const plan = usePlanStore()
const upgrade = useUpgrade()
const limitError = useLimitError()
const { show } = useToast()
const { errorCopy } = useAiText()
const titleId = useId()

const provider = ref<AiProvider>('anthropic')
const secret = ref('')
const formModel = ref<string | null>(null)
/** The model picked for the saved key, until it is saved. */
const savedModel = ref<string | null>(null)
const modelBusy = ref(false)
const modelLabelId = useId()
const formModelId = useId()
const editing = ref(false)
const busy = ref<'' | 'save' | 'check' | 'delete'>('')
const fieldError = ref('')
const message = ref<{ title: string; text: string } | null>(null)
const confirming = ref(false)

// Until the saved key is known the card shows its shape, not the empty "add a key" form (which would be wrong when
// a key exists). If the read fails the form shows, as before.
const keyFailed = ref(false)
const keyWaiting = computed(() => !ai.keyLoaded && !keyFailed.value)
onMounted(() => {
  if (!ai.keyLoaded) void ai.loadKey().catch(() => (keyFailed.value = true))
  // Without the list the pickers stay hidden and the default model is used.
  if (!ai.models.length) void ai.loadModels().catch(() => {})
})

const allowed = computed(() => plan.limit('byok.allowed') !== false)
const key = computed(() => ai.key)
const showForm = computed(() => !keyWaiting.value && allowed.value && (!key.value || editing.value))
const providerName = (p: AiProvider) => PROVIDER_NAMES[p]
const providers: AiProvider[] = ['anthropic', 'openai', 'minimax', 'deepseek', 'openrouter']
// The picker's model is nullable only for clearable lists; this one always holds a provider.
const choice = computed({
  get: () => provider.value,
  set: (p: AiProvider | null) => {
    if (!p || p === provider.value) return
    provider.value = p
    // A model belongs to its provider.
    formModel.value = null
  },
})
const choicesFor = (p: AiProvider | undefined) => ai.models.find(m => m.provider === p)
const providerOptions = providers.map(p => ({ value: p, label: providerName(p) }))
const providerId = useId()
const PREFIXES: Partial<Record<AiProvider, string>> = { anthropic: 'sk-ant-…', openrouter: 'sk-or-…' }
const placeholder = computed(() => PREFIXES[provider.value] ?? 'sk-…')

async function save() {
  fieldError.value = ''
  message.value = null
  const k = secret.value.trim()
  if (k.length < AI_RULES.ownKeyMin || k.length > AI_RULES.ownKeyMax) {
    fieldError.value = t('ai.key.invalid')
    return
  }
  if (!modelNameOk(formModel.value)) {
    message.value = { title: t('ai.model.label'), text: t('ai.model.invalid') }
    return
  }
  busy.value = 'save'
  try {
    await ai.saveKey(provider.value, k, formModel.value)
    editing.value = false
    show(t('ai.key.saved'), 'success')
  } catch (e) {
    if (isPortError(e, 'validation')) fieldError.value = t('ai.key.invalid')
    else if (!limitError.handle(e)) message.value = errorCopy(e)
  } finally {
    // The key never stays in the page, saved or not.
    secret.value = ''
    busy.value = ''
  }
}

watch(() => ai.key?.model ?? null, m => (savedModel.value = m), { immediate: true })
const modelChanged = computed(() => savedModel.value !== (key.value?.model ?? null))

async function saveModel() {
  if (!modelChanged.value || !modelNameOk(savedModel.value) || modelBusy.value) return
  message.value = null
  modelBusy.value = true
  try {
    await ai.setKeyModel(savedModel.value)
    show(t('ai.model.saved'), 'success')
  } catch (e) {
    if (!limitError.handle(e)) message.value = errorCopy(e)
  } finally {
    modelBusy.value = false
  }
}

async function check() {
  message.value = null
  busy.value = 'check'
  try {
    const k = await ai.checkKey()
    show(k.checkOk ? t('ai.key.checkOk') : t('ai.key.checkFail'), k.checkOk ? 'success' : 'error')
  } catch (e) {
    message.value = errorCopy(e)
  } finally {
    busy.value = ''
  }
}

async function remove() {
  busy.value = 'delete'
  try {
    await ai.deleteKey()
    confirming.value = false
    show(t('ai.key.deleted'))
  } catch (e) {
    confirming.value = false
    message.value = errorCopy(e)
  } finally {
    busy.value = ''
  }
}

function startReplace() {
  provider.value = key.value?.provider ?? 'anthropic'
  secret.value = ''
  formModel.value = key.value?.model ?? null
  fieldError.value = ''
  editing.value = true
}
</script>

<template>
  <section class="own-key" :aria-labelledby="titleId" data-testid="own-key">
    <h2 :id="titleId" class="own-key__title">{{ t('ai.key.title') }}</h2>

    <SkeletonRegion v-if="keyWaiting" class="own-key__wait" data-testid="own-key-skeleton">
      <UiSkeleton h="14px" w="90%" r="4px" />
      <UiSkeleton h="14px" w="60%" r="4px" />
      <UiSkeleton h="48px" r="10px" />
      <UiSkeleton h="48px" r="10px" />
      <UiSkeleton h="48px" r="12px" />
    </SkeletonRegion>

    <!-- locked by plan -->
    <template v-if="!keyWaiting && !allowed && !key">
      <p class="ui-note">{{ t('ai.key.lockedText') }}</p>
      <UiButton v-if="!plan.isPro && upgrade.available.value" block @click="upgrade.open()">{{ t('ai.common.upgrade') }}</UiButton>
    </template>

    <!-- saved -->
    <template v-if="key && !editing">
      <div class="own-key__saved">
        <b dir="ltr" class="own-key__masked">
          <ProviderMark :provider="key.provider" :size="20" />
          <span data-testid="own-key-masked">{{ providerName(key.provider) }} · ••••{{ key.last4 }}</span>
        </b>
        <span class="own-key__state" :class="key.checkOk ? 'own-key__state--ok' : 'own-key__state--bad'">{{ key.checkOk ? t('ai.key.works') : t('ai.key.failing') }}</span>
      </div>
      <p class="ui-note">
        {{ t('ai.key.checked', { when: relativeTime(key.checkedAt, locale) }) }}<template v-if="key.usable && key.checkOk"> · {{ t('ai.key.noCredits') }}</template>
      </p>
      <p v-if="key.reason" class="ui-note own-key__warn">{{ t('ai.key.notUsed') }}</p>
      <form v-if="allowed && choicesFor(key.provider)" class="own-key__prov" @submit.prevent="saveModel">
        <span :id="modelLabelId" class="own-key__prov-label">{{ t('ai.model.label') }}</span>
        <ModelPicker v-model="savedModel" :choices="choicesFor(key.provider)!" :aria-labelledby="modelLabelId" :disabled="modelBusy" />
        <UiButton v-if="modelChanged" type="submit" size="sm" :loading="modelBusy" :disabled="!modelNameOk(savedModel)" data-testid="own-key-model-save">{{ t('ai.model.save') }}</UiButton>
      </form>
      <div class="ui-actions ui-actions--gap-8">
        <UiButton size="sm" tone="secondary" :loading="busy === 'check'" @click="check">{{ t('ai.key.check') }}</UiButton>
        <UiButton v-if="allowed" size="sm" tone="secondary" @click="startReplace">{{ t('ai.key.replace') }}</UiButton>
        <UiButton size="sm" tone="ghost" @click="confirming = true">{{ t('ai.key.delete') }}</UiButton>
      </div>
    </template>

    <!-- empty or replacing -->
    <form v-if="showForm" class="own-key__form" autocomplete="off" @submit.prevent="save">
      <p v-if="!key" class="ui-note">{{ t('ai.key.lede') }}</p>
      <div class="own-key__prov">
        <label :for="providerId" class="own-key__prov-label">{{ t('ai.key.provider') }}</label>
        <UiSelect :id="providerId" v-model="choice" :options="providerOptions">
          <template #lead="{ option }"><ProviderMark :provider="option.value" :size="20" /></template>
          <template #option="{ option }">
            <ProviderMark :provider="option.value" :size="18" />
            <span lang="en" class="own-key__prov-name">{{ option.label }}</span>
          </template>
        </UiSelect>
      </div>
      <div v-if="choicesFor(provider)" class="own-key__prov">
        <label :for="formModelId" class="own-key__prov-label">{{ t('ai.model.label') }}</label>
        <ModelPicker :id="formModelId" v-model="formModel" :choices="choicesFor(provider)!" />
      </div>
      <UiField
        v-model="secret"
        type="password"
        name="ai-key"
        autocomplete="off"
        :label="t('ai.key.field')"
        :placeholder="placeholder"
        :error="fieldError"
        :maxlength="AI_RULES.ownKeyMax"
      />
      <UiButton type="submit" block :loading="busy === 'save'" data-testid="own-key-save">{{ t('ai.key.save') }}</UiButton>
      <UiButton v-if="editing" block tone="ghost" @click="editing = false">{{ t('ai.common.cancel') }}</UiButton>
    </form>

    <AiMessage v-if="message" :title="message.title" :text="message.text" tone="error" data-testid="own-key-error" />
    <p class="ui-note ui-note--sm">{{ t('ai.key.speechNote') }}</p>

    <UiDialog v-model:open="confirming" :title="t('ai.key.deleteTitle')">
      <p>{{ t('ai.key.deleteText') }}</p>
      <template #actions>
        <UiButton tone="danger" :loading="busy === 'delete'" @click="remove">{{ t('ai.key.delete') }}</UiButton>
        <UiButton tone="secondary" @click="confirming = false">{{ t('ai.common.cancel') }}</UiButton>
      </template>
    </UiDialog>
  </section>
</template>
