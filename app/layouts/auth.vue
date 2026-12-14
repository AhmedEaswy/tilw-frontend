<script setup lang="ts">
import '~/assets/css/features/app/index.css'
/**
 * Auth frame from "Sign in · existing member" (6:62, phone 6:100): studio photograph on one side,
 * signature + form column on the other, legal links at the bottom. Also hosts waitlist (6:63/6:64),
 * recovery (6:101/6:102), reset and invite screens (G1/G2 are built from this frame by owner decision).
 *
 * Page meta:
 *   authPhoto: 'portrait' (default, sign in) | 'glass' (waitlist)
 *   authBack:  route for the back button shown opposite the signature (recovery frames 6:101/6:102)
 */
const { t } = useI18n()
const route = useRoute()
const photo = computed(() => (route.meta.authPhoto === 'glass' ? '/media/glass.jpg' : '/media/portrait.jpg'))
const back = computed(() => route.meta.authBack as string | undefined)
// The password fields on these screens and the logo watching them (AuthHeading `peek`).
providePasswordPeek()
</script>

<template>
  <div class="auth-layout">
    <div class="auth-layout__photo" aria-hidden="true">
      <img :src="photo" alt="" class="auth-layout__img" :class="{ 'auth-layout__img--glass': route.meta.authPhoto === 'glass' }">
    </div>
    <main class="auth-layout__col">
      <div class="auth-layout__top">
        <NuxtLink to="/" class="auth-layout__brand" :aria-label="t('nav.home')"><BrandSignature :width="150" /></NuxtLink>
        <NuxtLink v-if="back" :to="back" class="auth-layout__back" :aria-label="t('common.back')">
          <UiGlyph name="arrow-back" :size="20" />
        </NuxtLink>
      </div>
      <div class="auth-layout__content"><slot /></div>
      <nav class="auth-layout__legal" :aria-label="t('nav.legal')">
        <NuxtLink to="/privacy" class="auth-layout__legal-link">{{ t('legal.privacy') }}</NuxtLink>
        <NuxtLink to="/terms" class="auth-layout__legal-link">{{ t('legal.terms') }}</NuxtLink>
        <LocaleSwitch class="auth-layout__locale" />
      </nav>
    </main>
  </div>
</template>
