<script setup lang="ts">
import '~/assets/css/features/app/index.css'
/**
 * Studio shell (Figma 6:18 desktop, 6:20 phone): 76px header with signature, section nav
 * (نصوصي · تسجيلاتي · الإعدادات) with a copper underline on the current section, and the profile
 * initial, which opens the account menu (ProfileMenu). On phones the nav moves to a bottom tab bar with glyphs.
 */
import type { GlyphName } from '~/components/ui/UiGlyph.vue'

const { t } = useI18n()
const route = useRoute()

const auth = useAuthStore()
// The admin section exists only for admins (the real API; the mock has none).
const sections = computed<{ to: string; key: string; icon: GlyphName }[]>(() => [
  { to: '/app/scripts', key: 'nav.scripts', icon: 'file' },
  { to: '/app/recordings', key: 'nav.recordings', icon: 'video' },
  { to: '/app/settings', key: 'nav.settings', icon: 'settings' },
  ...(auth.user?.isAdmin ? [{ to: '/admin', key: 'nav.admin', icon: 'privacy' as GlyphName }] : []),
])
const isCurrent = (to: string) => route.path === to || route.path.startsWith(`${to}/`)

// ---------- release 2: plan, one-time notices, upload queue ----------
const plan = usePlanStore()
// Header Upgrade: on Free while a paid plan is on sale (the same rule as the account menu's Upgrade).
const upgrade = useUpgrade()
const { show } = useToast()
const { locale } = useI18n()

// The upload queue starts and stops in plugins/uploads.client.ts, so it also runs under the studio's layout.
watch(() => auth.user?.id, (id) => {
  if (!id) return
  void plan.load()
  // deletion_cancelled comes back from sign-in (research §11).
  if (auth.consumeNotice() === 'deletion_cancelled') show(t('deletion.cancelledToast'), 'info', 8000)
}, { immediate: true })

watch(() => plan.notice, (n) => {
  if (!n) return
  plan.consumeNotice()
  if (n === 'pro_started') {
    const end = plan.my?.endsAt
    show(end ? t('plan.startedToast', { date: formatDay(end, locale.value) }) : t('plan.startedToastNoDate'), 'success', 8000, undefined, 'inside')
  } else {
    const active = plan.my?.limits.find(l => l.key === 'scripts.max_active')
    const over = typeof active?.value === 'number' && typeof active.usage === 'number' ? Math.max(0, active.usage - active.value) : 0
    show(over ? t('plan.endedToastReadOnly', { n: over }) : t('plan.endedToast'), 'info', 10000)
  }
}, { immediate: true })

useEventListener(window, 'focus', () => auth.user && plan.refreshIfStale())

// Feature 010: the rating card. The layout hosts it, so the eligibility read runs once per page load.
const rating = useRatingPrompt({ host: true })
</script>

<template>
  <div class="app-shell" :class="{ 'app-shell--phone-minimal': route.meta.phoneMinimal }">
    <header class="app-shell__header">
      <div class="app-shell__inner">
        <NuxtLink to="/app/scripts" class="app-shell__brand" :aria-label="t('nav.scripts')"><LogoMotion motion="pen" layout="signature" :width="200" :every="8" hover="blink" /></NuxtLink>
        <nav class="app-shell__nav" :aria-label="t('nav.main')">
          <NuxtLink
            v-for="s in sections"
            :key="s.to"
            :to="s.to"
            class="app-shell__nav-link"
            :aria-current="isCurrent(s.to) ? 'page' : undefined"
          >{{ t(s.key) }}</NuxtLink>
        </nav>
        <ClientOnly>
          <UiButton
            v-if="plan.my && !plan.isPro && upgrade.available.value"
            class="app-shell__upgrade"
            tone="cue"
            size="sm"
            :aria-label="t('upgrade.cta')"
            @click="upgrade.open()"
          >{{ t('upgrade.short') }}</UiButton>
        </ClientOnly>
        <ProfileMenu class="app-shell__profile" />
      </div>
    </header>

    <main class="app-shell__main"><slot /></main>

    <ClientOnly>
      <LimitDialog />
      <UpgradeDialog />
      <VerifyIdentityDialog />
      <LazyRatingCard v-if="rating.state.visible" />
    </ClientOnly>

    <nav class="app-shell__tabs" :aria-label="t('nav.main')">
      <NuxtLink
        v-for="s in sections"
        :key="s.to"
        :to="s.to"
        class="app-shell__tab"
        :aria-current="isCurrent(s.to) ? 'page' : undefined"
      >
        <UiGlyph :name="s.icon" :size="22" />
        <span>{{ t(s.key) }}</span>
      </NuxtLink>
    </nav>
  </div>
</template>
