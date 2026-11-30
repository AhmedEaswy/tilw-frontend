<script setup lang="ts">
/**
 * The admin console's account menu (top bar): name / email, settings, appearance (System / Light / Dark), language
 * (العربية / English), open the website in a new tab, sign out. Mirrors the studio's `shell/ProfileMenu.vue`:
 * appearance and language apply at once and are saved to the account (`useThemeChoice` / `useLocaleChoice`); both are
 * `menuitemradio` groups, so ↑/↓ walk through every option and Enter/Space picks one without closing the menu.
 * Keyboard: Enter/Space/↓ opens and focuses the first item, ↑ the last; ↑/↓ move, Home/End jump, Esc closes and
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

const initials = computed(() => (auth.user?.name ?? '').trim().split(/\s+/).map(w => w[0]).slice(0, 2).join('') || '?')

const { theme, choose: chooseTheme } = useThemeChoice()
const { locale, options: languages, choose: chooseLocale } = useLocaleChoice()
const themes = computed(() => [
  { value: 'system' as const, label: t('menu.themeSystem') },
  { value: 'light' as const, label: t('settings.themeLight') },
  { value: 'dark' as const, label: t('settings.themeDark') },
])

const items = () => [...(menu.value?.querySelectorAll<HTMLElement>('[role^="menuitem"]:not(:disabled)') ?? [])]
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
const route = useRoute()
watch(() => route.fullPath, () => hide(false))

async function onSignOut() {
  hide(false)
  await signOut()
}
</script>

<template>
  <div ref="root" class="adm-acct">
    <button
      ref="button"
      type="button"
      class="adm-acct__avatar"
      aria-haspopup="menu"
      :aria-expanded="open"
      :aria-controls="open ? menuId : undefined"
      :aria-label="t('admin.accountMenu')"
      data-testid="admin-account"
      @click="open ? hide() : show(null)"
      @keydown="onButtonKey"
    >{{ initials }}</button>

    <div v-if="open" :id="menuId" ref="menu" class="adm-acct__pop" role="menu" :aria-label="t('admin.accountMenu')" @keydown="onMenuKey">
      <p class="adm-acct__who"><b>{{ auth.user?.name }}</b><small class="adm-ltr">{{ auth.user?.email }}</small></p>
      <hr class="adm-acct__rule">
      <NuxtLink to="/app/settings" class="adm-acct__item" role="menuitem" tabindex="-1">
        <UiGlyph name="settings" :size="18" />{{ t('nav.settings') }}
      </NuxtLink>
      <hr class="adm-acct__rule">
      <div class="adm-acct__choice" role="group" :aria-label="t('menu.appearance')" data-testid="admin-menu-theme">
        <span class="adm-acct__choice-head" aria-hidden="true"><UiGlyph name="sun" :size="18" />{{ t('menu.appearance') }}</span>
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
      <div class="adm-acct__choice" role="group" :aria-label="t('menu.language')" data-testid="admin-menu-language">
        <span class="adm-acct__choice-head" aria-hidden="true"><UiGlyph name="language" :size="18" />{{ t('menu.language') }}</span>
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
      <hr class="adm-acct__rule">
      <a href="/" target="_blank" rel="noopener" class="adm-acct__item" role="menuitem" tabindex="-1" @click="hide(false)">
        <UiGlyph name="back" :size="18" />{{ t('admin.openSite') }}<span class="sr-only">({{ t('admin.newTab') }})</span>
      </a>
      <button type="button" class="adm-acct__item adm-acct__item--out" role="menuitem" tabindex="-1" :disabled="busy" @click="onSignOut">
        <UiGlyph name="sign-out" :size="18" />{{ t('auth.signOut') }}
      </button>
    </div>
  </div>
</template>
