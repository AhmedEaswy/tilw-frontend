<script setup lang="ts">
/**
 * Admin · settings (feature 006 US6, Figma D10 `313:2122`): the sign-up mode (with a confirmation that says what
 * changes), who formats on Tilw credits, the platform AI keys (typed once, never shown again: only set/source/last four/when), and feature flags.
 * Tabs (`?tab=`) show every section, or one: sign-up, features, search & AI visibility, AI, feature flags.
 * A key is kept only in the field until it is sent; the field is cleared after saving (SC-004).
 */
import { FLAG_KEY, isPortError, type AdminSettings, type AiKeyState, type FormatProvider, type SignupMode } from '~/services/types'
import { dateTime, utc } from '~/utils/admin'
import { modelNameOk } from '~/utils/modelName'
import { qk } from '~/services/query/keys'
import { PROVIDER_NAMES } from '~/components/brand/ProviderMark.vue'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('admin.nav.settings')} · ${t('admin.title')}` })
const { show } = useToast()
const errorText = useErrorText()

const services = useServices()
const settings = useResource({ key: qk.admin.settings, load: () => services.admin.settings(), staleTime: 0 })
const { data, error, reload: load } = settings
/** Put what a save answered in place of the settings (no reload needed). */
const patch = (fn: (s: AdminSettings) => AdminSettings) => data.value && settings.set(fn(data.value))

// ---------- sign-up mode ----------
const nextMode = ref<SignupMode | null>(null)
const modeOpen = useDialogRef(nextMode)
const modeBusy = ref(false)
/** The switch shows the choice waiting for confirmation, then what the server has. */
const openSignup = computed({
  get: () => (nextMode.value ?? data.value?.signupMode) === 'open',
  set: (on: boolean) => {
    const m: SignupMode = on ? 'open' : 'invite_only'
    nextMode.value = m === data.value?.signupMode ? null : m
  },
})
async function setMode() {
  const m = nextMode.value
  if (!m || modeBusy.value) return
  modeBusy.value = true
  try {
    settings.set(await services.admin.setSignupMode(m))
    show(t(`admin.settings.mode.done.${m}`), 'success')
    nextMode.value = null
  } catch (e) {
    show(errorText(e), 'error')
  } finally {
    modeBusy.value = false
  }
}

// ---------- who formats on Tilw credits ----------
const nextFormat = ref<FormatProvider | null>(null)
const formatOpen = useDialogRef(nextFormat)
const formatBusy = ref(false)
const formatLabelId = useId()
const FORMAT_PROVIDERS: FormatProvider[] = ['anthropic', 'minimax', 'deepseek', 'openrouter']
/** The select shows the choice waiting for confirmation, then what the server has. */
const formatChoice = computed({
  get: () => nextFormat.value ?? data.value?.formatProvider ?? 'anthropic',
  set: (p: FormatProvider | null) => (nextFormat.value = !p || p === data.value?.formatProvider ? null : p),
})
/** Anthropic is the default; the others can only be chosen once their key is set. */
const formatOptions = computed(() => FORMAT_PROVIDERS.map(p => ({
  value: p,
  label: PROVIDER_NAMES[p],
  disabled: p !== 'anthropic' && p !== data.value?.formatProvider && !data.value?.aiKeys.find(k => k.provider === p)?.set,
})))
const formatName = (p: FormatProvider | null | undefined) => ({ provider: p ? PROVIDER_NAMES[p] : '' })
async function setFormat() {
  const p = nextFormat.value
  if (!p || formatBusy.value) return
  formatBusy.value = true
  try {
    settings.set(await services.admin.setFormatProvider(p))
    show(t('admin.settings.format.done', formatName(p)), 'success')
    nextFormat.value = null
  } catch (e) {
    show(errorText(e, { validation: t('admin.settings.format.needsKey') }), 'error')
    nextFormat.value = null
  } finally {
    formatBusy.value = false
  }
}

// ---------- the model used on credits, for the chosen provider ----------
const formatModel = computed(() => data.value?.formatModels?.find(m => m.provider === data.value?.formatProvider))
const modelDraft = ref<string | null>(null)
watch(() => [formatModel.value?.provider, formatModel.value?.model] as const, () => (modelDraft.value = formatModel.value?.model ?? null), { immediate: true })
const modelChanged = computed(() => modelDraft.value !== (formatModel.value?.model ?? null))
const modelBusy = ref(false)
const modelLabelId = useId()
async function setModel() {
  const f = formatModel.value
  if (!f || !modelChanged.value || !modelNameOk(modelDraft.value) || modelBusy.value) return
  modelBusy.value = true
  try {
    settings.set(await services.admin.setFormatModel(f.provider, modelDraft.value))
    show(t('ai.model.saved'), 'success')
  } catch (e) {
    show(errorText(e, { validation: t('ai.model.invalid') }), 'error')
  } finally {
    modelBusy.value = false
  }
}

// ---------- feature 013: what a credit is worth, and the chosen model's token price ----------
/** The model the draft stands for: the provider's default when none is chosen. */
const draftModel = computed(() => modelDraft.value ?? formatModel.value?.default ?? '')
const savedModel = computed(() => formatModel.value?.model ?? formatModel.value?.default ?? '')
/** About how many times more credits the draft model uses than the saved one (a typical 4,000 in, 3,500 out). */
const costMultiple = computed(() => {
  const prices = data.value?.modelPrices ?? {}
  const cost = (m: string) => {
    const p = prices[m]
    return p ? 4000 * p.input + 3500 * p.output : null
  }
  const [next, now] = [cost(draftModel.value), cost(savedModel.value)]
  return next !== null && now ? Math.round((next / now) * 10) / 10 : null
})
const creditDraft = ref<number | null>(null)
watch(() => data.value?.creditUsd, v => (creditDraft.value = v ?? null), { immediate: true })
const priceIn = ref<number | null>(null)
const priceOut = ref<number | null>(null)
watch(() => [draftModel.value, data.value?.modelPrices] as const, ([m]) => {
  priceIn.value = data.value?.modelPrices?.[m]?.input ?? null
  priceOut.value = data.value?.modelPrices?.[m]?.output ?? null
}, { immediate: true })
const priceBusy = ref(false)
async function savePricing(send: () => Promise<AdminSettings>) {
  if (priceBusy.value) return
  priceBusy.value = true
  try {
    settings.set(await send())
    show(t('admin.settings.pricing.saved'), 'success')
  } catch (e) {
    show(errorText(e), 'error')
  } finally {
    priceBusy.value = false
  }
}
const saveCredit = () => savePricing(() => services.admin.setCreditUsd(Number(creditDraft.value)))
const savePrice = () => savePricing(() => services.admin.setModelPrice(draftModel.value, { input: Number(priceIn.value), output: Number(priceOut.value) }))

// ---------- platform keys ----------
const editing = ref<AiKeyState['provider'] | null>(null)
const keyText = ref('')
const project = ref('')
const keyError = ref('')
function startKey(p: AiKeyState['provider']) {
  editing.value = p
  keyText.value = ''
  project.value = ''
  keyError.value = ''
}
function cancelKey() {
  editing.value = null
  keyText.value = ''
  project.value = ''
}
const keyBusy = ref(false)
async function saveKey(p: AiKeyState['provider']) {
  if (keyBusy.value) return
  keyBusy.value = true
  keyError.value = ''
  const key = keyText.value.trim()
  try {
    const state = await services.admin.setAiKey(p, { key, ...(p === 'deepgram' && project.value.trim() ? { project: project.value.trim() } : {}) })
    keyText.value = ''
    project.value = ''
    editing.value = null
    patch(d => ({ ...d, aiKeys: d.aiKeys.map(k => (k.provider === p ? state : k)) }))
    show(t('admin.settings.keys.saved', { provider: p }), 'success')
  } catch (e) {
    keyError.value = isPortError(e, 'validation') ? (e.fields?.project ? t('admin.settings.keys.projectRequired') : t('admin.settings.keys.invalid')) : errorText(e)
  } finally {
    keyBusy.value = false
  }
}
const removing = ref<AiKeyState['provider'] | null>(null)
const removeOpen = useDialogRef(removing)
const removeBusy = ref(false)
async function removeKey() {
  const p = removing.value
  if (!p || removeBusy.value) return
  removeBusy.value = true
  try {
    const state = await services.admin.removeAiKey(p)
    patch(d => ({ ...d, aiKeys: d.aiKeys.map(k => (k.provider === p ? state : k)) }))
    show(t('admin.settings.keys.removed', { provider: p }), 'success')
    removing.value = null
  } catch (e) {
    show(errorText(e, { conflict: t('admin.settings.format.inUse', formatName(data.value?.formatProvider)) }), 'error')
    removing.value = null
  } finally {
    removeBusy.value = false
  }
}
const SOURCE_TONE = { stored: 'success', env: 'info', none: '' } as const

// ---------- flags ----------
const newKey = ref('')
const newDesc = ref('')
const newOn = ref(true)
const flagError = ref('')
const validKey = computed(() => FLAG_KEY.test(newKey.value.trim()))
// Flag writes answer one flag; the list (and its order) comes again from the server.
const saveFlag = useAction({ run: (x: { key: string; enabled: boolean; description?: string | null }) => services.admin.setFlag(x.key, { enabled: x.enabled, description: x.description }), invalidate: [qk.admin.settings] })
const dropFlag = useAction({ run: (key: string) => services.admin.removeFlag(key), invalidate: [qk.admin.settings] })
const addBusy = ref(false)
async function addFlag() {
  if (addBusy.value) return
  flagError.value = ''
  if (!validKey.value) {
    flagError.value = t('admin.settings.flags.keyRule')
    return
  }
  addBusy.value = true
  try {
    await saveFlag.run({ key: newKey.value.trim(), enabled: newOn.value, description: newDesc.value.trim() || null })
    newKey.value = ''
    newDesc.value = ''
    newOn.value = true
  } catch (e) {
    flagError.value = errorText(e, { validation: t('admin.settings.flags.keyRule') })
  } finally {
    addBusy.value = false
  }
}
/**
 * Flags with a save in flight and the value asked for: their switch shows it and is busy, so quick toggles can't land
 * out of order; afterwards it shows what the server has again (so a failed save flips back).
 */
const pendingFlags = ref<Map<string, boolean>>(new Map())
/** Saves one flag; true when the server took it. */
async function toggleFlag(key: string, enabled: boolean): Promise<boolean> {
  if (pendingFlags.value.has(key)) return false
  pendingFlags.value = new Map([...pendingFlags.value, [key, enabled]])
  try {
    await saveFlag.run({ key, enabled })
    return true
  } catch (e) {
    show(errorText(e), 'error')
    await load()
    return false
  } finally {
    const next = new Map(pendingFlags.value)
    next.delete(key)
    pendingFlags.value = next
  }
}

// ---------- features (named switches kept as flags) ----------
/** Feature 008: on unless an admin turned it off (no flag yet = on), like the apps read it. */
const floatingSwitch = computed(() => pendingFlags.value.get(FLOATING_FLAG) ?? data.value?.flags.find(f => f.key === FLOATING_FLAG)?.enabled ?? true)
async function setFloating(on: boolean) {
  if (await toggleFlag(FLOATING_FLAG, on)) show(t(`admin.settings.features.${on ? 'on' : 'off'}`), 'success')
}
/** Feature 010: the rating card's switch. Off unless an admin turned it on (the API creates it off). */
const RATING_FLAG = 'ratings.prompt'
const ratingSwitch = computed(() => pendingFlags.value.get(RATING_FLAG) ?? data.value?.flags.find(f => f.key === RATING_FLAG)?.enabled ?? false)
async function setRating(on: boolean) {
  if (await toggleFlag(RATING_FLAG, on)) show(t(`admin.settings.features.${on ? 'ratingOn' : 'ratingOff'}`), 'success')
}
/** Feature 010: the apps' store review prompt after a high rating. Off until the apps are published (the API creates it off). */
const STORE_RATING_FLAG = 'ratings.store_prompt'
const storeRatingSwitch = computed(() => pendingFlags.value.get(STORE_RATING_FLAG) ?? data.value?.flags.find(f => f.key === STORE_RATING_FLAG)?.enabled ?? false)
async function setStoreRating(on: boolean) {
  if (await toggleFlag(STORE_RATING_FLAG, on)) show(t(`admin.settings.features.${on ? 'storeRatingOn' : 'storeRatingOff'}`), 'success')
}
/** Named switches have their own row above; the list shows the rest. */
const NAMED_FLAGS = [FLOATING_FLAG, RATING_FLAG, STORE_RATING_FLAG]
const otherFlags = computed(() => data.value?.flags.filter(f => !NAMED_FLAGS.includes(f.key)) ?? [])

// ---------- tabs: every section, or one at a time (in the address as `?tab=`) ----------
const route = useRoute()
const TABS = ['all', 'signup', 'features', 'seo', 'ai', 'flags'] as const
type Tab = (typeof TABS)[number]
const tab = computed<Tab>(() => {
  const q = String(route.query.tab ?? '')
  return (TABS as readonly string[]).includes(q) ? (q as Tab) : 'all'
})
const tabTo = (x: Tab) => ({ query: { ...route.query, tab: x === 'all' ? undefined : x } })
const shows = (x: Exclude<Tab, 'all'>) => tab.value === 'all' || tab.value === x

const removingFlag = ref<string | null>(null)
const removeFlagOpen = useDialogRef(removingFlag)
const removeFlagBusy = ref(false)
async function removeFlag() {
  const key = removingFlag.value
  if (!key || removeFlagBusy.value) return
  removeFlagBusy.value = true
  try {
    await dropFlag.run(key)
    show(t('admin.settings.flags.removed', { key }), 'success')
    removingFlag.value = null
  } catch (e) {
    show(errorText(e), 'error')
  } finally {
    removeFlagBusy.value = false
  }
}
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.settings') }}</h1>
        <p class="adm-sub">{{ t('admin.settings.sub') }}</p>
      </div>
    </div>
    <AdminListState :loading="!data && !error" :loaded="!!data" :error="error" :empty="false" @retry="load" />

    <template v-if="data">
      <nav class="adm-seg adm-settings__tabs" :aria-label="t('admin.settings.tabs.label')" data-testid="settings-tabs">
        <NuxtLink v-for="x in TABS" :key="x" :to="tabTo(x)" replace :aria-current="tab === x ? 'page' : undefined">{{ t(`admin.settings.tabs.${x}`) }}</NuxtLink>
      </nav>

      <section v-if="shows('signup')" class="adm-group" aria-labelledby="mode-h">
        <div class="adm-ghead">
          <h2 id="mode-h">{{ t('admin.settings.mode.title') }}</h2>
          <span class="adm-chip adm-end" data-testid="signup-mode">{{ t(`admin.settings.mode.${data.signupMode}`) }}</span>
        </div>
        <div class="adm-panel">
          <UiToggle v-model="openSignup" class="adm-line adm-settings__mode" :label="t('admin.settings.mode.toggle')" :description="t('admin.settings.mode.explain')" :busy="modeBusy" data-testid="signup-toggle" />
        </div>
      </section>

      <section v-if="shows('features')" class="adm-group" aria-labelledby="features-h">
        <div class="adm-ghead">
          <h2 id="features-h">{{ t('admin.settings.features.title') }}</h2>
        </div>
        <div class="adm-panel">
          <UiToggle :model-value="floatingSwitch" class="adm-line" :label="t('admin.settings.features.floating')" :description="t('admin.settings.features.floatingExplain')" :busy="pendingFlags.has(FLOATING_FLAG)" data-testid="floating-toggle" @update:model-value="setFloating($event)" />
          <UiToggle :model-value="ratingSwitch" class="adm-line" :label="t('admin.settings.features.rating')" :description="t('admin.settings.features.ratingExplain')" :busy="pendingFlags.has(RATING_FLAG)" data-testid="rating-toggle" @update:model-value="setRating($event)" />
          <UiToggle :model-value="storeRatingSwitch" class="adm-line" :label="t('admin.settings.features.storeRating')" :description="t('admin.settings.features.storeRatingExplain')" :busy="pendingFlags.has(STORE_RATING_FLAG)" data-testid="store-rating-toggle" @update:model-value="setStoreRating($event)" />
        </div>
      </section>

      <SeoSettings v-if="shows('seo')" :seo="data.seo" @saved="settings.set($event)" />

      <section v-if="shows('ai')" class="adm-group" aria-labelledby="keys-h">
        <div class="adm-ghead stack">
          <h2 id="keys-h">{{ t('admin.settings.keys.title') }}</h2>
          <p class="adm-gsub">{{ t('admin.settings.keys.explain') }}</p>
        </div>
        <div class="adm-panel">
          <div class="adm-line" data-testid="format-provider">
            <span class="adm-lab"><b :id="formatLabelId">{{ t('admin.settings.format.label') }}</b><small>{{ t('admin.settings.format.explain') }}</small></span>
            <span class="adm-ctl">
              <UiSelect v-model="formatChoice" class="adm-settings__format" :options="formatOptions" :aria-labelledby="formatLabelId" :disabled="formatBusy" size="sm">
                <template #lead="{ option }"><ProviderMark :provider="option.value" :size="16" /></template>
                <template #option="{ option }">
                  <ProviderMark :provider="option.value" :size="18" />
                  <span class="adm-settings__format-name" lang="en">{{ option.label }}</span>
                </template>
              </UiSelect>
            </span>
          </div>
          <form v-if="formatModel" class="adm-line" data-testid="format-model" @submit.prevent="setModel">
            <span class="adm-lab"><b :id="modelLabelId">{{ t('ai.model.label') }}</b><small>{{ t('admin.settings.model.explain', formatName(data.formatProvider)) }}</small></span>
            <span class="adm-ctl adm-settings__model-ctl">
              <ModelPicker v-model="modelDraft" class="adm-settings__model" :choices="formatModel" :aria-labelledby="modelLabelId" :disabled="modelBusy" size="sm" />
              <button v-if="modelChanged" type="submit" class="adm-btn primary" :disabled="modelBusy || !modelNameOk(modelDraft)">{{ t('common.save') }}</button>
            </span>
          </form>
          <p v-if="modelChanged && costMultiple !== null" class="adm-note" data-testid="model-cost-warning">{{ t('admin.settings.pricing.multiple', { n: costMultiple }) }}</p>
          <p v-else-if="modelChanged && !data.modelPrices?.[draftModel]" class="adm-note">{{ t('admin.settings.pricing.needed', { model: draftModel }) }}</p>
          <form class="adm-line" data-testid="model-price" @submit.prevent="savePrice">
            <span class="adm-lab"><b>{{ t('admin.settings.pricing.price') }}</b><small><span class="adm-ltr">{{ draftModel }}</span> · {{ t('admin.settings.pricing.perMillion') }}</small></span>
            <span class="adm-ctl">
              <label class="adm-fcol"><span class="adm-flab">{{ t('admin.settings.pricing.input') }}</span><input v-model.number="priceIn" class="adm-input adm-ltr" type="number" min="0" max="1000" step="any" required></label>
              <label class="adm-fcol"><span class="adm-flab">{{ t('admin.settings.pricing.output') }}</span><input v-model.number="priceOut" class="adm-input adm-ltr" type="number" min="0" max="1000" step="any" required></label>
              <button type="submit" class="adm-btn primary" :disabled="priceBusy">{{ t('common.save') }}</button>
            </span>
          </form>
          <form class="adm-line" data-testid="credit-price" @submit.prevent="saveCredit">
            <span class="adm-lab"><b>{{ t('admin.settings.pricing.credit') }}</b><small>{{ t('admin.settings.pricing.creditExplain') }}</small></span>
            <span class="adm-ctl">
              <input v-model.number="creditDraft" class="adm-input adm-ltr" type="number" min="0.0001" max="1" step="any" required :aria-label="t('admin.settings.pricing.credit')">
              <button type="submit" class="adm-btn primary" :disabled="priceBusy || creditDraft === data.creditUsd">{{ t('common.save') }}</button>
            </span>
          </form>
          <div v-for="k in data.aiKeys" :key="k.provider" class="adm-line" :data-testid="`key-${k.provider}`">
            <span class="adm-settings__prov">
              <ProviderMark :provider="k.provider" :size="22" />
              <span class="adm-lab"><b class="adm-ltr">{{ PROVIDER_NAMES[k.provider] }}</b><small>{{ t(`admin.settings.keys.use.${k.provider}`) }}{{ k.project ? ` · ${k.project}` : '' }}</small></span>
            </span>
            <span class="adm-ctl">
              <span class="adm-settings__state">
                <span class="adm-chip" :class="SOURCE_TONE[k.source]">{{ t(`admin.settings.keys.source.${k.source}`) }}</span>
                <span v-if="k.last4" class="adm-ltr adm-settings__last4">…{{ k.last4 }}</span>
                <span v-if="k.updatedAt" class="adm-muted" :title="utc(k.updatedAt)">{{ dateTime(k.updatedAt, locale) }}</span>
              </span>
              <template v-if="editing !== k.provider">
                <button type="button" class="adm-btn" @click="startKey(k.provider)">{{ k.set ? t('admin.settings.keys.replace') : t('admin.settings.keys.add') }}</button>
                <button v-if="k.source === 'stored'" type="button" class="adm-link danger" @click="removing = k.provider">{{ t('admin.settings.keys.remove') }}</button>
              </template>
            </span>
            <form v-if="editing === k.provider" class="adm-subform" autocomplete="off" @submit.prevent="saveKey(k.provider)">
              <label class="adm-fcol adm-fcol--grow"><span class="adm-flab">{{ t('admin.settings.keys.newKey') }}</span>
                <input v-model="keyText" class="adm-input adm-ltr" type="password" autocomplete="new-password" spellcheck="false" minlength="8" maxlength="500" required>
              </label>
              <label v-if="k.provider === 'deepgram'" class="adm-fcol adm-settings__project"><span class="adm-flab">{{ t('admin.settings.keys.project') }}</span>
                <input v-model="project" class="adm-input adm-ltr" type="text" maxlength="100" autocomplete="off">
              </label>
              <span class="adm-settings__key-actions">
                <button type="submit" class="adm-btn primary" :disabled="keyText.trim().length < 8 || keyBusy">{{ t('common.save') }}</button>
                <button type="button" class="adm-btn" @click="cancelKey">{{ t('common.cancel') }}</button>
              </span>
              <p v-if="keyError" class="adm-err adm-settings__full" role="alert">{{ keyError }}</p>
            </form>
          </div>
          <p class="adm-foot">{{ t('admin.settings.keys.cleared') }}</p>
        </div>
      </section>

      <section v-if="shows('ai')" class="adm-group" aria-labelledby="routing-h">
        <div class="adm-ghead stack">
          <h2 id="routing-h">{{ t('admin.settings.routing.title') }}</h2>
          <p class="adm-gsub">{{ t('admin.settings.routing.explain') }}</p>
        </div>
        <FormatRouting :settings="data" @saved="settings.set($event)" />
      </section>

      <section v-if="shows('flags')" class="adm-group" aria-labelledby="flags-h">
        <div class="adm-ghead">
          <h2 id="flags-h">{{ t('admin.settings.flags.title') }}</h2>
          <span class="adm-gsub">{{ t('admin.settings.flags.explain') }}</span>
        </div>
        <div class="adm-panel">
          <ul v-if="otherFlags.length" class="adm-list" :aria-label="t('admin.settings.flags.title')">
            <li v-for="f in otherFlags" :key="f.key" class="adm-line">
              <span class="adm-lab"><b class="adm-ltr">{{ f.key }}</b><small v-if="f.description">{{ f.description }}</small></span>
              <span class="adm-ctl">
                <span class="adm-meta">{{ t('admin.settings.flags.changed') }} <span :title="utc(f.updatedAt)">{{ dateTime(f.updatedAt, locale) }}</span></span>
                <UiToggle :model-value="pendingFlags.get(f.key) ?? f.enabled" :label="f.key" hide-label :busy="pendingFlags.has(f.key)" @update:model-value="toggleFlag(f.key, $event)" />
                <button type="button" class="adm-link danger" :aria-label="`${t('admin.settings.flags.remove')} ${f.key}`" @click="removingFlag = f.key">{{ t('admin.settings.flags.remove') }}</button>
              </span>
            </li>
          </ul>
          <div class="adm-foot stack">
            <form class="adm-addrow" @submit.prevent="addFlag">
              <label class="adm-fcol"><span class="adm-flab">{{ t('admin.settings.flags.key') }}</span><input v-model="newKey" class="adm-input adm-ltr adm-settings__flag-key" placeholder="ai.captions" maxlength="64"></label>
              <label class="adm-fcol adm-fcol--grow"><span class="adm-flab">{{ t('admin.settings.flags.description') }}</span><input v-model="newDesc" class="adm-input" dir="auto" maxlength="200"></label>
              <UiToggle v-model="newOn" class="adm-settings__flag-on" :label="t('admin.settings.flags.on')" size="sm" label-position="end" />
              <button type="submit" class="adm-btn primary" :disabled="addBusy">{{ t('admin.settings.flags.add') }}</button>
            </form>
            <p class="adm-hint" :class="{ 'adm-err': flagError }" role="status">{{ flagError || t('admin.settings.flags.keyRule') }}</p>
          </div>
        </div>
      </section>
    </template>

    <AdminConfirmDialog
      v-model:open="modeOpen"
      :title="nextMode ? t(`admin.settings.mode.confirm.${nextMode}.title`) : ''"
      :text="nextMode ? t(`admin.settings.mode.confirm.${nextMode}.text`) : ''"
      :confirm-label="nextMode ? t(`admin.settings.mode.confirm.${nextMode}.action`) : ''"
      :busy="modeBusy"
      @confirm="setMode"
    />
    <AdminConfirmDialog
      v-model:open="formatOpen"
      :title="t('admin.settings.format.confirm.title', formatName(nextFormat))"
      :text="t('admin.settings.format.confirm.text', formatName(nextFormat))"
      :confirm-label="t('admin.settings.format.confirm.action', formatName(nextFormat))"
      :busy="formatBusy"
      @confirm="setFormat"
    />
    <AdminConfirmDialog
      v-model:open="removeOpen"
      :title="t('admin.settings.keys.removeTitle', { provider: removing ?? '' })"
      :text="t('admin.settings.keys.removeText')"
      :confirm-label="t('admin.settings.keys.remove')"
      tone="danger"
      :busy="removeBusy"
      @confirm="removeKey"
    />
    <AdminConfirmDialog
      v-model:open="removeFlagOpen"
      :title="t('admin.settings.flags.removeTitle', { key: removingFlag ?? '' })"
      :text="t('admin.settings.flags.removeText')"
      :confirm-label="t('admin.settings.flags.remove')"
      tone="danger"
      :busy="removeFlagBusy"
      @confirm="removeFlag"
    />
  </div>
</template>
