<script setup lang="ts">
/**
 * Admin · settings: what search engines, social previews and AI agents read about the landing page. Prefilled with the
 * built-in wording until the first save.
 */
import { isPortError, type AdminSettings, type LandingSeo } from '~/services/types'
import { cleanSeo, resolveSeo, SEO_LIMITS, seoErrors, type SeoError } from '~/utils/seo'

const props = defineProps<{ seo: LandingSeo | null }>()
const emit = defineEmits<{ saved: [settings: AdminSettings] }>()

const { t } = useI18n()
const { show } = useToast()
const errorText = useErrorText()
const services = useServices()

const LANGS = [{ code: 'ar', dir: 'rtl', label: 'langAr' }, { code: 'en', dir: 'ltr', label: 'langEn' }] as const

function draft(seo: LandingSeo | null) {
  const s = resolveSeo(seo)
  return { ar: { ...s.ar }, en: { ...s.en }, imageUrl: s.imageUrl ?? '', indexable: s.indexable, agentSummary: s.agentSummary ?? '' }
}
const form = reactive(draft(props.seo))
watch(() => props.seo, seo => Object.assign(form, draft(seo)))

const errors = ref<Record<string, SeoError>>({})
const busy = ref(false)
const message = (key: string) => (errors.value[key] ? t(`admin.settings.seo.${errors.value[key]}`) : '')
const count = (value: string, max: number) => t('admin.settings.seo.count', { n: value.length, max })

async function save() {
  if (busy.value) return
  const seo = cleanSeo(form)
  errors.value = seoErrors(seo)
  if (Object.keys(errors.value).length) return
  busy.value = true
  try {
    emit('saved', await services.admin.setLandingSeo(seo))
    show(t('admin.settings.seo.saved'), 'success')
  } catch (e) {
    show(errorText(e, isPortError(e, 'validation') ? { validation: t('admin.settings.seo.badUrl') } : undefined), 'error')
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <section class="adm-group" aria-labelledby="seo-h">
    <div class="adm-ghead stack">
      <h2 id="seo-h">{{ t('admin.settings.seo.title') }}</h2>
      <p class="adm-gsub">{{ t('admin.settings.seo.explain') }}</p>
    </div>
    <form class="adm-panel" data-testid="seo-form" novalidate @submit.prevent="save">
      <fieldset v-for="l in LANGS" :key="l.code" class="adm-seo__lang">
        <legend>{{ t(`admin.settings.seo.${l.label}`) }}</legend>
        <label class="adm-label">
          <span class="adm-seo__head">{{ t('admin.settings.seo.pageTitle') }}<span class="adm-hint">{{ count(form[l.code].title, SEO_LIMITS.title) }}</span></span>
          <input v-model="form[l.code].title" class="adm-input" :dir="l.dir" :lang="l.code" :maxlength="SEO_LIMITS.title" :aria-invalid="errors[`${l.code}.title`] ? 'true' : undefined" :data-testid="`seo-title-${l.code}`">
          <span v-if="message(`${l.code}.title`)" class="adm-err" role="alert">{{ message(`${l.code}.title`) }}</span>
        </label>
        <label class="adm-label">
          <span class="adm-seo__head">{{ t('admin.settings.seo.description') }}<span class="adm-hint">{{ count(form[l.code].description, SEO_LIMITS.description) }}</span></span>
          <textarea v-model="form[l.code].description" class="adm-input" rows="2" :dir="l.dir" :lang="l.code" :maxlength="SEO_LIMITS.description" :aria-invalid="errors[`${l.code}.description`] ? 'true' : undefined" :data-testid="`seo-description-${l.code}`" />
          <span v-if="message(`${l.code}.description`)" class="adm-err" role="alert">{{ message(`${l.code}.description`) }}</span>
        </label>
        <div class="adm-seo__preview" :dir="l.dir" :lang="l.code" role="group" :aria-label="t('admin.settings.seo.preview')">
          <b>{{ form[l.code].title }}</b>
          <p>{{ form[l.code].description }}</p>
        </div>
      </fieldset>

      <div class="adm-seo__lang">
        <label class="adm-label">
          {{ t('admin.settings.seo.imageUrl') }}
          <input v-model="form.imageUrl" class="adm-input adm-ltr" type="url" inputmode="url" placeholder="https://" :maxlength="SEO_LIMITS.imageUrl" :aria-invalid="errors.imageUrl ? 'true' : undefined" data-testid="seo-image">
          <span :class="errors.imageUrl ? 'adm-err' : 'adm-hint'">{{ message('imageUrl') || t('admin.settings.seo.imageHint') }}</span>
        </label>
        <label class="adm-label">
          <span class="adm-seo__head">{{ t('admin.settings.seo.agentSummary') }}<span class="adm-hint">{{ count(form.agentSummary, SEO_LIMITS.agentSummary) }}</span></span>
          <textarea v-model="form.agentSummary" class="adm-input" rows="3" dir="auto" :maxlength="SEO_LIMITS.agentSummary" data-testid="seo-agent" />
          <span class="adm-hint">{{ t('admin.settings.seo.agentHint') }}</span>
        </label>
      </div>

      <UiToggle v-model="form.indexable" class="adm-line adm-settings__mode" :label="t('admin.settings.seo.indexable')" :description="t('admin.settings.seo.indexableHint')" data-testid="seo-indexable" />

      <div class="adm-foot">
        <span class="adm-hint">{{ t('admin.settings.seo.rebuild') }}</span>
        <button type="submit" class="adm-btn primary adm-end" :disabled="busy">{{ t('admin.settings.seo.save') }}</button>
      </div>
    </form>
  </section>
</template>
