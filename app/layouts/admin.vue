<script setup lang="ts">
/**
 * Admin console layout (feature 006, Figma D1 `308:404`, D12 `316:2114`, narrow D14 `317:2221` / `317:2318`):
 * a fixed side rail on the inline-start side with the sections, a top bar with the people search, the environment
 * badge, a link back to the studio and the admin's menu. From 1024px the rail collapses to icons or expands from the
 * button beside the logo (remembered in this browser); with no choice made it is full from 1280px and icons below.
 * Under 1024px it is a drawer.
 */
import '~/assets/css/features/admin/index.css'
import type { GlyphName } from '~/components/ui/UiGlyph.vue'
import type { AdminSection } from '~/services/types'

const { t } = useI18n()
const route = useRoute()
const router = useRouter()
const config = useRuntimeConfig()
const mockMode = config.public.servicesMode === 'mock'

// Feature 007: each item names the section it needs (null = any admin); sections the admin can't view are hidden.
const { can } = useAdminPermissions()
type NavItem = { to: string; key: string; icon: GlyphName; section: AdminSection | null; need?: 'view' | 'edit' }
const allGroups: { key: string; items: NavItem[] }[] = [
  { key: 'overview', items: [
    { to: '/admin', key: 'dashboard', icon: 'dashboard', section: null },
    { to: '/admin/analytics', key: 'analytics', icon: 'up', section: 'users' },
  ] },
  { key: 'people', items: [
    { to: '/admin/users', key: 'users', icon: 'privacy', section: 'users' },
    { to: '/admin/waitlist', key: 'waitlist', icon: 'clock', section: 'users' },
    { to: '/admin/invitations', key: 'invitations', icon: 'mail', section: 'users' },
    // Feature 010: ratings and reviews.
    { to: '/admin/feedback', key: 'feedback', icon: 'star-outline', section: 'feedback' },
  ] },
  { key: 'money', items: [
    { to: '/admin/plans', key: 'plans', icon: 'file', section: 'plans' },
    { to: '/admin/subscriptions', key: 'subscriptions', icon: 'pin', section: 'money' },
    { to: '/admin/payments', key: 'payments', icon: 'check', section: 'money' },
  ] },
  { key: 'ai', items: [
    { to: '/admin/ai/usage', key: 'usage', icon: 'sun', section: 'ai' },
    { to: '/admin/ai/calls', key: 'calls', icon: 'keyboard', section: 'ai' },
    { to: '/admin/ai/ledger', key: 'ledger', icon: 'archive', section: 'ai' },
  ] },
  { key: 'system', items: [
    { to: '/admin/audit', key: 'audit', icon: 'edit', section: 'audit' },
    { to: '/admin/settings', key: 'settings', icon: 'settings', section: 'settings' },
    // Every /admin/admins route needs admins: edit, reads too.
    { to: '/admin/admins', key: 'admins', icon: 'field-lock', section: 'admins', need: 'edit' },
  ] },
]
const groups = computed(() => allGroups
  .map(g => ({ ...g, items: g.items.filter(i => !i.section || can(i.section, i.need ?? 'view')) }))
  .filter(g => g.items.length))
const isCurrent = (to: string) => (to === '/admin' ? route.path.replace(/\/$/, '') === '/admin' : route.path === to || route.path.startsWith(`${to}/`))

const env = computed(() => {
  if (mockMode) return { label: t('admin.env.demo'), tone: 'info' }
  const e = String(config.public.environment || 'local')
  return e === 'production' ? { label: t('admin.env.production'), tone: 'error' } : e === 'staging' ? { label: t('admin.env.staging'), tone: 'warning' } : { label: t('admin.env.local'), tone: 'neutral' }
})

const search = ref(typeof route.query.q === 'string' && route.path === '/admin/users' ? route.query.q : '')
function find() {
  const q = search.value.trim()
  void router.push({ path: '/admin/users', query: q ? { q } : {} })
}

// Rail size from 1024px: the admin's choice, else full from 1280px and icons below (the CSS default, so no flash).
// Both are read after mount so the first client render matches the server's.
const railPref = useLocalStorage<'mini' | 'full' | null>('tilw-admin-rail', null, { initOnMounted: true })
const mounted = useMounted()
const midWidth = useMediaQuery('(max-width: 1279px)')
const railMini = computed(() => railPref.value === 'mini' || (railPref.value !== 'full' && mounted.value && midWidth.value))
const toggleRail = () => (railPref.value = railMini.value ? 'full' : 'mini')

const drawer = ref(false)
watch(() => route.fullPath, () => (drawer.value = false))
useHead({ htmlAttrs: { class: 'adm-html' } })
</script>

<template>
  <div class="adm-shell" :class="{ 'is-open': drawer, 'adm-shell--rail-mini': railPref === 'mini', 'adm-shell--rail-full': railPref === 'full' }">
    <a href="#adm-main" class="adm-shell__skip">{{ t('admin.skip') }}</a>
    <aside class="adm-shell__rail" :aria-label="t('admin.title')">
      <div class="adm-shell__brand">
        <NuxtLink to="/admin" class="adm-shell__logo" :aria-label="t('admin.title')"><BrandSignature :width="138" /></NuxtLink>
        <button
          type="button"
          class="adm-shell__fold"
          :aria-label="railMini ? t('admin.rail.expand') : t('admin.rail.collapse')"
          :title="railMini ? t('admin.rail.expand') : t('admin.rail.collapse')"
          :aria-expanded="!railMini"
          data-testid="rail-toggle"
          @click="toggleRail"
        >
          <UiGlyph :name="railMini ? 'expand' : 'menu'" :size="18" />
        </button>
        <span class="adm-shell__tag">{{ t('admin.title') }}</span>
        <button type="button" class="adm-shell__close" :aria-label="t('common.close')" @click="drawer = false"><UiGlyph name="close" :size="20" /></button>
      </div>
      <nav :aria-label="t('admin.title')">
        <div v-for="g in groups" :key="g.key" class="adm-shell__group">
          <p class="adm-shell__group-label">{{ t(`admin.nav.${g.key}`) }}</p>
          <NuxtLink
            v-for="i in g.items"
            :key="i.to"
            :to="i.to"
            class="adm-shell__item"
            :aria-current="isCurrent(i.to) ? 'page' : undefined"
            :title="t(`admin.nav.${i.key}`)"
          >
            <UiGlyph :name="i.icon" :size="18" />
            <span class="adm-shell__label">{{ t(`admin.nav.${i.key}`) }}</span>
          </NuxtLink>
        </div>
      </nav>
    </aside>
    <div v-if="drawer" class="ui-scrim adm-shell__scrim" aria-hidden="true" @click="drawer = false" />

    <div class="adm-shell__body">
      <header class="adm-shell__top">
        <button type="button" class="adm-shell__burger" :aria-label="t('admin.menu')" :aria-expanded="drawer" @click="drawer = !drawer"><UiGlyph name="menu" :size="22" /></button>
        <form role="search" class="adm-shell__find" @submit.prevent="find">
          <UiGlyph name="search" :size="16" />
          <input v-model="search" type="search" :dir="search ? 'auto' : undefined" :placeholder="t('admin.topSearch')" :aria-label="t('admin.topSearch')">
        </form>
        <span class="adm-chip" :class="env.tone" data-testid="env-badge">{{ env.label }}</span>
        <NuxtLink to="/app/scripts" class="adm-btn ghost">{{ t('admin.backToStudio') }}</NuxtLink>
        <AdminAccountMenu />
      </header>
      <main id="adm-main" class="adm-shell__main" tabindex="-1">
        <slot />
      </main>
    </div>
  </div>
</template>
