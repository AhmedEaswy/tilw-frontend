<script setup lang="ts">
/**
 * Scripts from an older version (US8, T092): consent (6:68) → choose (6:69) → confirm (6:70 / 6:71).
 * Old scripts are read only after the user agrees, because on a shared computer they may belong to
 * someone else. Adding one saves a new copy to the account; the original stays in this browser.
 */
import type { LegacyScript } from '~/services/types'

definePageMeta({ layout: 'app' })
const { t } = useI18n()
useHead({ title: () => `${t('settings.legacyTitle')} · tilwprompter` })
const auth = useAuthStore()
const scripts = useScriptsStore()
const errorText = useErrorText()
const { show } = useToast()

const step = ref<'consent' | 'choose' | 'confirm'>('consent')
const found = ref<LegacyScript[]>([])
const chosen = ref<LegacyScript | null>(null)
const added = ref(new Set<string>())
// Reading old scripts and adding one are both actions: one busy flag and one error line, cleared when either starts.
const scanning = useAction({ run: () => useServices().legacy.scan() })
const adding = useAction({ run: (s: LegacyScript) => scripts.create(s.title, s.body) })
const busy = computed(() => scanning.busy.value || adding.busy.value)
const last = ref<'scan' | 'add' | null>(null)
const failure = computed(() => (last.value === 'scan' ? scanning.error.value : last.value === 'add' ? adding.error.value : null))
const error = computed(() => (failure.value ? errorText(failure.value) : ''))

async function scan() {
  last.value = 'scan'
  try {
    found.value = await scanning.run(undefined)
    step.value = 'choose'
  } catch { /* shown in the banner */ }
}
function choose(s: LegacyScript) {
  chosen.value = s
  step.value = 'confirm'
}
async function add() {
  const s = chosen.value
  if (!s) return
  last.value = 'add'
  try {
    const created = await adding.run(s)
    added.value = new Set([...added.value, s.key])
    show(t('settings.legacyAdded', { title: created.title }))
    step.value = 'choose'
  } catch { /* shown in the banner */ }
}
</script>

<template>
  <!-- 6:68 -->
  <TaskCard v-if="step === 'consent'" :kicker="t('settings.legacyKicker')" :title="t('settings.legacyTitle')" :lede="t('settings.legacyConsent')">
    <p class="ui-lede">{{ t('settings.legacyNext') }}</p>
    <UiBanner v-if="error" tone="error">{{ error }}</UiBanner>
    <template #actions>
      <UiButton :loading="busy" @click="scan">{{ t('settings.legacyShow') }}</UiButton>
      <UiButton tone="secondary" to="/app/settings">{{ t('common.cancel') }}</UiButton>
    </template>
  </TaskCard>

  <!-- 6:69 -->
  <section v-else-if="step === 'choose'" class="recover-page">
    <h1 class="recover-page__title">{{ t('settings.legacyListTitle') }}</h1>
    <p v-if="found.length" class="recover-page__lede">{{ t('settings.legacyListLede') }}</p>
    <UiEmptyLine v-else class="recover-page__empty" motion="blink" :text="t('settings.legacyNone')" />
    <ul v-if="found.length" class="recover-page__list">
      <li v-for="s in found" :key="s.key" class="recover-page__item">
        <UiGlyph class="recover-page__icon" :name="s.kind === 'draft' ? 'file' : 'video'" :size="22" />
        <span class="recover-page__text"><b class="recover-page__name" dir="auto">{{ s.title }}</b><small class="recover-page__kind">{{ s.kind === 'draft' ? t('settings.legacyDraft') : t('settings.legacySaved') }}</small></span>
        <span v-if="added.has(s.key)" class="recover-page__done">{{ t('settings.legacyDone') }}</span>
        <button v-else type="button" class="recover-page__pick" @click="choose(s)">{{ t('settings.legacyPick') }}</button>
      </li>
    </ul>
    <UiButton tone="secondary" to="/app/settings" class="recover-page__back">{{ t('settings.backToSettings') }}</UiButton>
  </section>

  <!-- 6:70 / 6:71 -->
  <TaskCard v-else :kicker="t('settings.legacyKicker')" :title="t('settings.legacyConfirmTitle')" :lede="t('settings.legacyConfirmLede')">
    <div class="recover-page__chosen">
      <b class="recover-page__chosen-title" dir="auto">{{ chosen?.title }}</b>
      <small class="recover-page__chosen-email" dir="ltr">{{ auth.user?.email }}</small>
    </div>
    <UiBanner v-if="error" tone="error">{{ error }}</UiBanner>
    <template #actions>
      <UiButton :loading="busy" @click="add">{{ t('settings.legacyAdd') }}</UiButton>
      <UiButton tone="secondary" @click="step = 'choose'">{{ t('common.back') }}</UiButton>
    </template>
  </TaskCard>
</template>
