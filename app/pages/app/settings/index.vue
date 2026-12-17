<script setup lang="ts">
/**
 * Preferences (US8, T090): 6:65 desktop, 6:104 phone. The plan card with what Pro adds (link to the full Plan & usage
 * page), then one row per area: the signed-in account (first), storage, AI platforms, phone links, reading settings
 * (the same account-wide values rehearsal edits, G15), install app (only when the browser can install it), export,
 * scripts from an older version; then privacy and terms,
 * sign out, and the delete-account entry (G4). Language and appearance live in the account menu (ProfileMenu).
 */
definePageMeta({ layout: 'app' })
const { t, localeProperties } = useI18n()
useHead({ title: () => `${t('nav.settings')} · tilwprompter` })
const auth = useAuthStore()
const reader = useReaderStore()
const { show } = useToast()
const { signOut, busy: signingOut } = useSignOut()
const upgrade = useUpgrade()

// ---------- release 2 (R2-1 `264:1017`): plan card, plan badge on the account row, Storage row ----------
const plan = usePlanStore()
const storage = useStorageStore()
onMounted(() => {
  if (!plan.my) void plan.load()
  void storage.load().catch(() => {})
})
const planName = computed(() => (plan.my ? (plan.isPro ? t('plan.proName') : t('plan.freeName')) : ''))
// Feature 005: AI platforms row with the balance.
const ai = useAiStore()
const { renewDate } = useAiText()
onMounted(() => ai.refreshCredits())
const aiHint = computed(() => (ai.balance === null ? t('ai.credits.settingsHintLoading') : t('ai.credits.settingsHint', { n: ai.balance, date: renewDate.value })))
const storageHint = computed(() => {
  const st = storage.status
  if (!st || st.state === 'none') return t('settings.storageHintNone')
  if (st.state === 'revoked') return t('storage.revoked')
  return t('settings.storageHintLinked', { mode: t(`storage.mode.${st.syncMode}`) })
})

// ---------- reading settings drawer ----------
const readingOpen = ref(false)
const readingView = ref<'main' | 'more'>('main')
const panel = ref<{ focus: () => void }>()
function openReading() {
  if (auth.user) reader.settings = { ...auth.user.reading }
  readingView.value = 'main'
  readingOpen.value = true
  nextTick(() => panel.value?.focus())
}
function closeReading() {
  reader.flushSettings()
  readingOpen.value = false
}
onKeyStroke('Escape', () => readingOpen.value && (readingView.value === 'more' ? (readingView.value = 'main') : closeReading()))
watch(() => reader.settingsError, v => v && show(t('reader.settings.saveFailed'), 'error', 6000))
onBeforeUnmount(() => reader.flushSettings())

// Feature 010: "Rate Tilw" opens the rating card at any time (hidden while the ratings.prompt flag is off).
const rating = useRatingPrompt()
</script>

<template>
  <div class="settings-page">
    <h1 class="settings-page__title">{{ t('nav.settings') }}</h1>

    <!-- plan: same card and "why" block as Plan & usage, with the way to the full page -->
    <section class="settings-page__plan" :aria-label="t('plan.title')">
      <SkeletonRegion v-if="!plan.my && (plan.loading || !plan.error)" data-testid="settings-plan-skeleton">
        <PlanOverviewSkeleton />
      </SkeletonRegion>
      <PlanOverview v-else-if="plan.my" :my="plan.my" @upgrade="upgrade.open()">
        <template #card-actions>
          <UiButton tone="secondary" to="/app/settings/plan" class="settings-page__full-plan" data-testid="settings-full-plan">{{ t('settings.viewFullPlan') }}</UiButton>
        </template>
      </PlanOverview>
      <!-- The plan didn't load: keep the way to the full page. -->
      <UiButton v-else tone="secondary" to="/app/settings/plan" class="settings-page__full-plan settings-page__full-plan--alone" data-testid="settings-full-plan">{{ t('settings.viewFullPlan') }}</UiButton>
    </section>

    <div class="settings-page__rows">
      <NuxtLink to="/app/settings/account" class="settings-page__row settings-page__row--account" data-testid="settings-account">
        <span class="settings-page__lead"><BrandAvatar :name="auth.user?.name" :size="44" /></span>
        <span class="settings-page__text">
          <b class="settings-page__label"><bdi>{{ auth.user?.name }}</bdi></b>
          <small class="settings-page__hint settings-page__hint--email"><bdi dir="ltr">{{ auth.user?.email }}</bdi></small>
        </span>
        <ProTag v-if="planName && plan.isPro" />
        <span v-else-if="planName" class="settings-page__plan-badge">{{ planName }}</span>
        <UiSkeleton v-else-if="plan.loading" h="27px" w="64px" r="999px" />
        <UiGlyph class="settings-page__chev" name="arr" :size="20" />
      </NuxtLink>
      <NuxtLink to="/app/settings/storage" class="settings-page__row">
        <span class="settings-page__lead"><span class="settings-page__icon settings-page__drive" :class="`is-${storage.status?.state ?? 'none'}`">
          <DriveMark :size="22" />
          <i v-if="storage.status?.state === 'linked'" class="settings-page__dot settings-page__dot--ok" aria-hidden="true" />
          <i v-else-if="storage.status?.state === 'revoked'" class="settings-page__dot settings-page__dot--bad" aria-hidden="true" />
        </span></span>
        <span class="settings-page__text"><b class="settings-page__label">{{ t('storage.title') }}</b><UiSkeleton v-if="!storage.status && storage.loading" class="settings-page__hint-skel" h="15px" w="min(260px, 70%)" r="4px" /><small v-else class="settings-page__hint">{{ storageHint }}</small></span>
        <span class="settings-page__go">{{ t('settings.open') }}</span>
      </NuxtLink>
      <NuxtLink to="/app/settings/ai" class="settings-page__row" data-testid="settings-ai">
        <span class="settings-page__lead"><UiGlyph class="settings-page__icon" name="ai" :size="24" /></span>
        <span class="settings-page__text"><b class="settings-page__label">{{ t('ai.credits.title') }}</b><small class="settings-page__hint">{{ aiHint }}</small></span>
        <span class="settings-page__go">{{ t('settings.open') }}</span>
      </NuxtLink>
      <NuxtLink to="/app/settings/phone-links" class="settings-page__row">
        <span class="settings-page__lead"><UiGlyph class="settings-page__icon" name="headset" :size="24" /></span>
        <span class="settings-page__text"><b class="settings-page__label">{{ t('link.history.pageTitle') }}</b><small class="settings-page__hint">{{ t('link.history.rowHint') }}</small></span>
        <span class="settings-page__go">{{ t('settings.open') }}</span>
      </NuxtLink>
      <NuxtLink to="/remote" class="settings-page__row" data-testid="settings-remote">
        <span class="settings-page__lead"><UiGlyph class="settings-page__icon" name="play" :size="24" /></span>
        <span class="settings-page__text"><b class="settings-page__label">{{ t('settings.remoteRowTitle') }}</b><small class="settings-page__hint">{{ t('settings.remoteRowHint') }}</small></span>
        <span class="settings-page__go">{{ t('settings.open') }}</span>
      </NuxtLink>
      <button type="button" class="settings-page__row" @click="openReading">
        <span class="settings-page__lead"><UiGlyph class="settings-page__icon" name="settings" :size="24" /></span>
        <span class="settings-page__text"><b class="settings-page__label">{{ t('reader.settings.title') }}</b><small class="settings-page__hint">{{ t('settings.readingHint') }}</small></span>
        <span class="settings-page__go">{{ t('settings.open') }}</span>
      </button>
      <!-- Hidden unless this browser can install the app (and it isn't installed already). -->
      <InstallAppButton wrap-class="settings-page__install" button-class="settings-page__row">
        <span class="settings-page__lead"><UiGlyph class="settings-page__icon" name="download" :size="24" /></span>
        <span class="settings-page__text"><b class="settings-page__label">{{ t('pwa.install') }}</b><small class="settings-page__hint">{{ t('pwa.settingsHint') }}</small></span>
        <span class="settings-page__go">{{ t('pwa.installGo') }}</span>
      </InstallAppButton>
      <button v-if="rating.enabled.value" type="button" class="settings-page__row" data-testid="settings-rate-row" @click="rating.open('menu')">
        <span class="settings-page__lead"><UiGlyph class="settings-page__icon" name="star-outline" :size="24" /></span>
        <span class="settings-page__text">
          <b class="settings-page__label">{{ t('rating.settingsTitle') }}</b>
          <small class="settings-page__hint">{{ rating.state.latest ? t('rating.settingsLatest', { n: rating.state.latest.score }) : t('rating.settingsHint') }}</small>
        </span>
        <span class="settings-page__go">{{ t('rating.settingsButton') }}</span>
      </button>
      <NuxtLink to="/app/settings/export" class="settings-page__row">
        <span class="settings-page__lead"><UiGlyph class="settings-page__icon" name="download" :size="24" /></span>
        <span class="settings-page__text"><b class="settings-page__label">{{ t('settings.exportTitle') }}</b><small class="settings-page__hint">{{ t('settings.exportHint') }}</small></span>
        <span class="settings-page__go">{{ t('settings.download') }}</span>
      </NuxtLink>
      <NuxtLink to="/app/settings/recover" class="settings-page__row">
        <span class="settings-page__lead"><UiGlyph class="settings-page__icon" name="rewind" :size="24" /></span>
        <span class="settings-page__text"><b class="settings-page__label">{{ t('settings.legacyTitle') }}</b><small class="settings-page__hint">{{ t('settings.legacyHint') }}</small></span>
        <span class="settings-page__go">{{ t('settings.open') }}</span>
      </NuxtLink>
    </div>

    <footer class="settings-page__foot">
      <nav class="settings-page__legal" :aria-label="t('legal.docs')">
        <NuxtLink to="/privacy" class="settings-page__legal-link">{{ t('legal.privacy') }}</NuxtLink>
        <NuxtLink to="/terms" class="settings-page__legal-link">{{ t('legal.terms') }}</NuxtLink>
      </nav>
      <button type="button" class="settings-page__out" :disabled="signingOut" @click="signOut">{{ t('auth.signOut') }}</button>
    </footer>

    <section class="settings-page__danger" :aria-labelledby="'danger-h'">
      <div>
        <h2 id="danger-h" class="settings-page__danger-title">{{ t('settings.deleteTitle') }}</h2>
        <p class="settings-page__danger-text">{{ t('settings.deleteHint') }}</p>
      </div>
      <UiButton tone="secondary" to="/app/settings/delete" class="settings-page__delete">{{ t('settings.deleteOpen') }}</UiButton>
    </section>

    <FromScratchCredit class="settings-page__credit" />

    <!-- reading settings: same panel as rehearsal, without the per-script direction -->
    <div v-if="readingOpen" class="ui-scrim" aria-hidden="true" @click="closeReading" />
    <SettingsPanel
      v-if="readingOpen"
      ref="panel"
      v-model:view="readingView"
      class="settings-page__drawer"
      :settings="reader.settings"
      :ui-direction="localeProperties.dir === 'rtl' ? 'rtl' : 'ltr'"
      :show-direction="false"
      @update="reader.updateSettings"
      @close="closeReading"
    />
  </div>
</template>
