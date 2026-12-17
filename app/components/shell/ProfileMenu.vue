<script setup lang="ts">
/**
 * Profile button in the studio header (6:18) with an account menu: profile, settings, install app (only when the
 * browser can install it), appearance (System / Light /
 * Dark), language (العربية / English), back to the website, sign out. Appearance and language apply at once and are
 * saved to the account (`useThemeChoice` / `useLocaleChoice`); both are `menuitemradio` groups, so ↑/↓ walk through
 * every option like any other item and Enter/Space picks one without closing the menu.
 * Under the centred identity sits the plan (opens Plan & usage; Free adds Upgrade); a paid plan also marks the avatar.
 * Figma draws only the initial; the menu itself has no frame yet (logged in gaps.md) and is built from the
 * design-system surfaces, switch and glyphs.
 * Keyboard: Enter/Space/↓ opens and focuses the first item, ↑/↓ move, Home/End jump, Esc closes and
 * returns focus to the button, Tab leaves the menu.
 */
const { t } = useI18n()
const auth = useAuthStore()
const { signOut, busy } = useSignOut()

const open = ref(false)
const root = ref<HTMLElement>()
const button = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const menuId = useId()

// Release 2 (US2): the plan and, on Free, Upgrade to Pro from the account menu.
const plan = usePlanStore()
const upgrade = useUpgrade()
onMounted(() => {
  if (!plan.my) void plan.load()
})
const planName = computed(() => (plan.my ? t(plan.isPro ? 'plan.proName' : 'plan.freeName') : ''))
const accountLabel = computed(() => {
  const name = auth.user?.name ?? ''
  return plan.isPro ? t('nav.accountPlan', { name, plan: planName.value }) : t('nav.account', { name })
})
function openUpgrade() {
  open.value = false
  upgrade.open()
}

// Feature 010: "Rate Tilw" opens the rating card at any time (hidden while the ratings.prompt flag is off).
const rating = useRatingPrompt()
function openRating() {
  hide()
  void rating.open('menu')
}

const { theme, choose: chooseTheme } = useThemeChoice()
const { locale, options: languages, choose: chooseLocale } = useLocaleChoice()
const themes = computed(() => [
  { value: 'system' as const, label: t('menu.themeSystem') },
  { value: 'light' as const, label: t('settings.themeLight') },
  { value: 'dark' as const, label: t('settings.themeDark') },
])

const items = () => [...(menu.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? [])]
function focusItem(i: number) {
  const list = items()
  if (!list.length) return
  list[(i + list.length) % list.length]!.focus()
}

async function show(focus: 'first' | 'last' | null = 'first') {
  open.value = true
  await nextTick()
  if (focus) focusItem(focus === 'first' ? 0 : -1)
}
function hide(returnFocus = true) {
  if (!open.value) return
  open.value = false
  if (returnFocus) button.value?.focus()
}

function onButtonKey(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    void show('first')
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    void show('last')
  }
}
function onMenuKey(e: KeyboardEvent) {
  const list = items()
  const i = list.indexOf(document.activeElement as HTMLElement)
  if (e.key === 'ArrowDown') focusItem(i + 1)
  else if (e.key === 'ArrowUp') focusItem(i - 1)
  else if (e.key === 'Home') focusItem(0)
  else if (e.key === 'End') focusItem(-1)
  else if (e.key === 'Escape') hide()
  else if (e.key === 'Tab') return hide(false)
  else return
  e.preventDefault()
}

onClickOutside(root, () => hide(false))
// Close when navigating with one of the links.
const route = useRoute()
watch(() => route.fullPath, () => hide(false))

async function onSignOut() {
  hide(false)
  await signOut()
}
</script>

<template>
  <div ref="root" class="profile-menu">
    <button
      ref="button"
      type="button"
      class="profile-menu__avatar"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      :aria-label="accountLabel"
      @click="open ? hide() : show(null)"
      @keydown="onButtonKey"
    ><BrandAvatar :name="auth.user?.name" :paid="plan.isPro" /></button>

    <div v-if="open" :id="menuId" ref="menu" class="profile-menu__menu" role="menu" :aria-label="t('nav.account', { name: auth.user?.name ?? '' })" @keydown="onMenuKey">
      <div class="profile-menu__who">
        <BrandAvatar :name="auth.user?.name" :size="64" :paid="plan.isPro" />
        <span class="profile-menu__id">
          <b class="profile-menu__name">{{ auth.user?.name }}</b>
          <small class="profile-menu__email" dir="ltr">{{ auth.user?.email }}</small>
        </span>
      </div>
      <!-- The plan, right behind the account: opens Plan & usage; Free also gets the way to upgrade. -->
      <div v-if="plan.my" class="profile-menu__plan" :class="{ 'profile-menu__plan--paid': plan.isPro }" role="none">
        <NuxtLink to="/app/settings/plan" class="profile-menu__plan-link" role="menuitem" tabindex="-1" data-testid="menu-plan">
          <span class="profile-menu__plan-label">{{ t('plan.yourPlan') }}</span>
          <ProTag v-if="plan.isPro" />
          <b v-else class="profile-menu__plan-name">{{ planName }}</b>
        </NuxtLink>
        <button v-if="!plan.isPro && upgrade.available.value" type="button" class="profile-menu__upgrade" role="menuitem" tabindex="-1" :aria-label="t('upgrade.cta')" @click="openUpgrade">{{ t('upgrade.short') }}</button>
      </div>
      <hr class="profile-menu__rule">
      <NuxtLink to="/app/settings/account" class="profile-menu__item" role="menuitem" tabindex="-1">
        <UiGlyph name="edit" :size="18" />{{ t('nav.profile') }}
      </NuxtLink>
      <NuxtLink to="/app/settings" class="profile-menu__item" role="menuitem" tabindex="-1">
        <UiGlyph name="settings" :size="18" />{{ t('nav.settings') }}
      </NuxtLink>
      <!-- This device as the remote of a studio (another computer, the app or a phone). -->
      <NuxtLink to="/remote" class="profile-menu__item" role="menuitem" tabindex="-1" data-testid="menu-remote">
        <UiGlyph name="play" :size="18" />{{ t('nav.useAsRemote') }}
      </NuxtLink>
      <button v-if="rating.enabled.value" type="button" class="profile-menu__item" role="menuitem" tabindex="-1" data-testid="menu-rate" @click="openRating">
        <UiGlyph name="star-outline" :size="18" />{{ t('rating.menu') }}
      </button>
      <!-- Hidden unless this browser can install the app (and it isn't installed already). -->
      <InstallAppButton menu-item wrap-class="profile-menu__install" button-class="profile-menu__item">
        <UiGlyph name="download" :size="18" />{{ t('pwa.install') }}
      </InstallAppButton>
      <hr class="profile-menu__rule">
      <div class="profile-menu__choice" role="group" :aria-label="t('menu.appearance')" data-testid="menu-theme">
        <span class="profile-menu__choice-head" aria-hidden="true"><UiGlyph name="sun" :size="18" />{{ t('menu.appearance') }}</span>
        <div class="ui-segbar ui-segbar--fill">
          <button
            v-for="th in themes"
            :key="th.value"
            type="button"
            role="menuitemradio"
            :aria-checked="theme === th.value"
            tabindex="-1"
            @click="chooseTheme(th.value)"
          >{{ th.label }}</button>
        </div>
      </div>
      <div class="profile-menu__choice" role="group" :aria-label="t('menu.language')" data-testid="menu-language">
        <span class="profile-menu__choice-head" aria-hidden="true"><UiGlyph name="language" :size="18" />{{ t('menu.language') }}</span>
        <div class="ui-segbar ui-segbar--fill">
          <button
            v-for="l in languages"
            :key="l.code"
            type="button"
            role="menuitemradio"
            :lang="l.code"
            :class="{ 'ui-segbar__item--lat': l.code === 'en' }"
            :aria-checked="locale === l.code"
            tabindex="-1"
            @click="chooseLocale(l.code)"
          >{{ l.name }}</button>
        </div>
      </div>
      <hr class="profile-menu__rule">
      <NuxtLink to="/" class="profile-menu__item" role="menuitem" tabindex="-1">
        <UiGlyph name="back" :size="18" />{{ t('nav.backToSite') }}
      </NuxtLink>
      <button type="button" class="profile-menu__item profile-menu__item--out" role="menuitem" tabindex="-1" :disabled="busy" @click="onSignOut">
        <UiGlyph name="sign-out" :size="18" />{{ t('auth.signOut') }}
      </button>
    </div>
  </div>
</template>
