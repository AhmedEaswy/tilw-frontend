<script setup lang="ts">
/**
 * Admin · settings (format reliability 2c): the models the admin added (a provider and a model id, several from one
 * provider allowed, each with its token price) and the two routes taken from them: line breaks and marks only, and
 * spelling fixes or rewording. In a route the first model is used and the next ones are its fallbacks. An empty route
 * keeps the chosen provider and its model. Everything is edited here and sent with one save.
 */
import type { AdminSettings, FormatModelEntry, FormatModelEntryInput, FormatProvider, FormatRouteName, FormatRoutes } from '~/services/types'
import { modelNameOk } from '~/utils/modelName'
import { PROVIDER_NAMES } from '~/components/brand/ProviderMark.vue'

const props = defineProps<{ settings: AdminSettings }>()
const emit = defineEmits<{ saved: [settings: AdminSettings] }>()

const { t } = useI18n()
const { show } = useToast()
const errorText = useErrorText()
const services = useServices()

const PROVIDERS: FormatProvider[] = ['anthropic', 'minimax', 'deepseek', 'openrouter']
const ROUTES: FormatRouteName[] = ['basic', 'words']
const keyOf = (e: FormatModelEntry) => `${e.provider} ${e.model}`

const list = ref<FormatModelEntryInput[]>([])
const routes = ref<FormatRoutes>({ basic: [], words: [] })
function reset() {
  list.value = props.settings.formatModelList.map(e => ({ ...e }))
  routes.value = { basic: props.settings.formatRoutes.basic.map(e => ({ ...e })), words: props.settings.formatRoutes.words.map(e => ({ ...e })) }
}
watch(() => [props.settings.formatModelList, props.settings.formatRoutes], reset, { immediate: true })

const plain = (entries: FormatModelEntry[]) => JSON.stringify(entries.map(e => ({ provider: e.provider, model: e.model })))
const changed = computed(() => plain(list.value) !== plain(props.settings.formatModelList)
  || ROUTES.some(r => plain(routes.value[r]) !== plain(props.settings.formatRoutes[r])))

const priceOf = (e: FormatModelEntryInput) => (e.input != null && e.output != null ? { input: e.input, output: e.output } : props.settings.modelPrices[e.model] ?? null)
const hasKey = (p: FormatProvider) => p === 'anthropic' || !!props.settings.aiKeys.find(k => k.provider === p)?.set

/** Moves one item up (-1) or down (1) in a list. */
function move<T>(items: T[], i: number, by: -1 | 1) {
  const j = i + by
  if (j < 0 || j >= items.length) return
  const next = [...items]
  ;[next[i], next[j]] = [next[j]!, next[i]!]
  return next
}

// ---------- the model list ----------
const providerOptions = computed(() => PROVIDERS.map(p => ({ value: p, label: PROVIDER_NAMES[p] })))
const addProvider = ref<FormatProvider>('openrouter')
const addModel = ref('')
const addIn = ref<number | null>(null)
const addOut = ref<number | null>(null)
const addProviderId = useId()
watch(addModel, (m) => {
  const known = props.settings.modelPrices[m.trim()]
  addIn.value = known?.input ?? null
  addOut.value = known?.output ?? null
})
const addError = computed(() => {
  const model = addModel.value.trim()
  if (!model) return ''
  if (!modelNameOk(model)) return t('ai.model.invalid')
  if (list.value.some(e => keyOf(e) === keyOf({ provider: addProvider.value, model }))) return t('admin.settings.routing.duplicate')
  if (addIn.value == null || addOut.value == null || Number.isNaN(addIn.value) || Number.isNaN(addOut.value)) return t('admin.settings.routing.needsPrice')
  return ''
})
function addEntry() {
  const model = addModel.value.trim()
  if (!model || addError.value) return
  const known = props.settings.modelPrices[model]
  const typed = { input: Number(addIn.value), output: Number(addOut.value) }
  const same = known && known.input === typed.input && known.output === typed.output
  list.value = [...list.value, { provider: addProvider.value, model, ...(same ? {} : typed) }]
  addModel.value = ''
}
function removeEntry(i: number) {
  const gone = list.value[i]
  if (!gone) return
  list.value = list.value.filter((_, j) => j !== i)
  for (const r of ROUTES) routes.value[r] = routes.value[r].filter(e => keyOf(e) !== keyOf(gone))
}
function moveEntry(i: number, by: -1 | 1) {
  list.value = move(list.value, i, by) ?? list.value
}

// ---------- the routes ----------
const routePick = reactive<Record<FormatRouteName, string | null>>({ basic: null, words: null })
const routeOptions = (r: FormatRouteName) => list.value
  .filter(e => !routes.value[r].some(x => keyOf(x) === keyOf(e)))
  .map(e => ({ value: keyOf(e), label: `${PROVIDER_NAMES[e.provider]} · ${e.model}`, disabled: !hasKey(e.provider) }))
function addToRoute(r: FormatRouteName) {
  const entry = list.value.find(e => keyOf(e) === routePick[r])
  if (!entry) return
  routes.value[r] = [...routes.value[r], { provider: entry.provider, model: entry.model }]
  routePick[r] = null
}
function moveInRoute(r: FormatRouteName, i: number, by: -1 | 1) {
  routes.value[r] = move(routes.value[r], i, by) ?? routes.value[r]
}
function removeFromRoute(r: FormatRouteName, i: number) {
  routes.value[r] = routes.value[r].filter((_, j) => j !== i)
}

// ---------- save ----------
const busy = ref(false)
async function save() {
  if (busy.value || !changed.value) return
  busy.value = true
  try {
    emit('saved', await services.admin.setFormatRouting({ models: list.value, routes: routes.value }))
    show(t('admin.settings.routing.saved'), 'success')
  } catch (e) {
    show(errorText(e, { validation: t('admin.settings.routing.invalid') }), 'error')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <div class="adm-panel" data-testid="format-routing">
    <div class="adm-line">
      <span class="adm-lab"><b>{{ t('admin.settings.routing.models') }}</b><small>{{ t('admin.settings.routing.modelsExplain') }}</small></span>
    </div>
    <ol v-if="list.length" class="adm-list" :aria-label="t('admin.settings.routing.models')" data-testid="format-model-list">
      <li v-for="(e, i) in list" :key="keyOf(e)" class="adm-line">
        <span class="adm-settings__prov">
          <ProviderMark :provider="e.provider" :size="18" />
          <span class="adm-lab"><b class="adm-ltr">{{ e.model }}</b><small><span lang="en">{{ PROVIDER_NAMES[e.provider] }}</span><template v-if="priceOf(e)"> · <span class="adm-ltr">{{ priceOf(e)!.input }} / {{ priceOf(e)!.output }}</span> {{ t('admin.settings.pricing.perMillion') }}</template></small></span>
        </span>
        <span class="adm-ctl">
          <button type="button" class="adm-btn" :disabled="i === 0" :aria-label="`${t('admin.settings.routing.up')} ${e.model}`" @click="moveEntry(i, -1)">↑</button>
          <button type="button" class="adm-btn" :disabled="i === list.length - 1" :aria-label="`${t('admin.settings.routing.down')} ${e.model}`" @click="moveEntry(i, 1)">↓</button>
          <button type="button" class="adm-link danger" :aria-label="`${t('admin.settings.routing.remove')} ${e.model}`" @click="removeEntry(i)">{{ t('admin.settings.routing.remove') }}</button>
        </span>
      </li>
    </ol>
    <p v-else class="adm-note">{{ t('admin.settings.routing.noModels') }}</p>
    <form class="adm-line" data-testid="format-model-add" @submit.prevent="addEntry">
      <span class="adm-ctl">
        <span class="adm-fcol"><span :id="addProviderId" class="adm-flab">{{ t('admin.settings.routing.provider') }}</span>
          <UiSelect v-model="addProvider" :options="providerOptions" :aria-labelledby="addProviderId" size="sm">
            <template #lead="{ option }"><ProviderMark :provider="option.value" :size="16" /></template>
          </UiSelect>
        </span>
        <label class="adm-fcol adm-fcol--grow"><span class="adm-flab">{{ t('admin.settings.routing.modelId') }}</span><input v-model="addModel" class="adm-input adm-ltr" maxlength="100" spellcheck="false" autocomplete="off" placeholder="vendor/model" data-testid="format-model-id"></label>
        <label class="adm-fcol"><span class="adm-flab">{{ t('admin.settings.pricing.input') }}</span><input v-model.number="addIn" class="adm-input adm-ltr" type="number" min="0" max="1000" step="any"></label>
        <label class="adm-fcol"><span class="adm-flab">{{ t('admin.settings.pricing.output') }}</span><input v-model.number="addOut" class="adm-input adm-ltr" type="number" min="0" max="1000" step="any"></label>
        <button type="submit" class="adm-btn" :disabled="!addModel.trim() || !!addError">{{ t('admin.settings.routing.add') }}</button>
      </span>
      <p v-if="addError" class="adm-err adm-settings__full" role="alert">{{ addError }}</p>
    </form>

    <div v-for="r in ROUTES" :key="r" class="adm-line" :data-testid="`format-route-${r}`">
      <span class="adm-lab"><b>{{ t(`admin.settings.routing.route.${r}`) }}</b><small>{{ t(`admin.settings.routing.route.${r}Explain`) }}</small></span>
      <ol v-if="routes[r].length" class="adm-list adm-settings__full" :aria-label="t(`admin.settings.routing.route.${r}`)">
        <li v-for="(e, i) in routes[r]" :key="keyOf(e)" class="adm-line">
          <span class="adm-settings__prov">
            <ProviderMark :provider="e.provider" :size="16" />
            <span class="adm-lab"><b class="adm-ltr">{{ e.model }}</b><small>{{ i === 0 ? t('admin.settings.routing.first') : t('admin.settings.routing.fallback', { n: i }) }}</small></span>
          </span>
          <span class="adm-ctl">
            <button type="button" class="adm-btn" :disabled="i === 0" :aria-label="`${t('admin.settings.routing.up')} ${e.model}`" @click="moveInRoute(r, i, -1)">↑</button>
            <button type="button" class="adm-btn" :disabled="i === routes[r].length - 1" :aria-label="`${t('admin.settings.routing.down')} ${e.model}`" @click="moveInRoute(r, i, 1)">↓</button>
            <button type="button" class="adm-link danger" :aria-label="`${t('admin.settings.routing.remove')} ${e.model}`" @click="removeFromRoute(r, i)">{{ t('admin.settings.routing.remove') }}</button>
          </span>
        </li>
      </ol>
      <p v-else class="adm-note adm-settings__full">{{ t('admin.settings.routing.emptyRoute') }}</p>
      <span class="adm-ctl adm-settings__full">
        <UiSelect v-model="routePick[r]" :options="routeOptions(r)" :label="t(`admin.settings.routing.route.${r}`)" :placeholder="t('admin.settings.routing.pick')" :disabled="!routeOptions(r).length" size="sm" />
        <button type="button" class="adm-btn" :disabled="!routePick[r]" @click="addToRoute(r)">{{ t('admin.settings.routing.addToRoute') }}</button>
      </span>
    </div>

    <div class="adm-foot">
      <span class="adm-ctl">
        <button type="button" class="adm-btn" :disabled="!changed || busy" @click="reset">{{ t('common.cancel') }}</button>
        <button type="button" class="adm-btn primary" :disabled="!changed || busy" data-testid="format-routing-save" @click="save">{{ t('common.save') }}</button>
      </span>
    </div>
  </div>
</template>
