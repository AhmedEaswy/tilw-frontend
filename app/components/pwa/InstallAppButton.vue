<script setup lang="ts">
/**
 * "Install app": the landing nav, the studio's account menu and the Settings list. Chromium: shows the browser's
 * install prompt. iPhone / iPad (no prompt): a short hint sheet, Share → Add to Home Screen. Hidden when already
 * installed or when the browser can't install. Client-only (the install state exists only in the browser).
 * Each place restyles it: `buttonClass` / `wrapClass` add its own classes, the default slot replaces the button's
 * content (icon + label), and `menuItem` makes the button an item of a role="menu" (roving focus).
 * Styles: assets/css/components/install-app.css, plus the place's own file.
 */
const props = withDefaults(defineProps<{ buttonClass?: string; wrapClass?: string; menuItem?: boolean }>(), { buttonClass: '', wrapClass: '', menuItem: false })
const { t } = useI18n()
const { canInstall, isStandalone, isIos, install } = usePwaInstall()
const hint = ref(false)
const show = computed(() => !isStandalone.value && (canInstall.value || isIos.value))

async function onClick() {
  if (canInstall.value) await install()
  else if (isIos.value) hint.value = true
}
</script>

<template>
  <ClientOnly>
    <span v-if="show" class="pwa-install" :class="props.wrapClass">
      <button
        type="button"
        class="pwa-install__btn"
        :class="props.buttonClass"
        :role="props.menuItem ? 'menuitem' : undefined"
        :tabindex="props.menuItem ? -1 : undefined"
        :aria-label="t('pwa.installLabel')"
        :aria-expanded="isIos && !canInstall ? hint : undefined"
        @click="onClick"
      >
        <slot>
          <svg class="pwa-install__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4v11M7 10l5 5 5-5M5 20h14" /></svg>
          {{ t('pwa.install') }}
        </slot>
      </button>
      <div v-if="hint" class="pwa-install__sheet" role="dialog" :aria-label="t('pwa.iosTitle')" @keydown.esc="hint = false">
        <p class="pwa-install__title">{{ t('pwa.iosTitle') }}</p>
        <ol class="pwa-install__steps">
          <li>
            <svg class="pwa-install__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v12M8 7l4-4 4 4M6 11H5v10h14V11h-1" /></svg>
            {{ t('pwa.iosStep1') }}
          </li>
          <li>
            <svg class="pwa-install__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M12 8v8M8 12h8" /></svg>
            {{ t('pwa.iosStep2') }}
          </li>
        </ol>
        <button type="button" class="pwa-install__close" @click="hint = false">{{ t('pwa.close') }}</button>
      </div>
    </span>
  </ClientOnly>
</template>
