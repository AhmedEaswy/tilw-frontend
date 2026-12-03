<script setup lang="ts">
/**
 * Legal document page (Figma 6:81 privacy, 6:82 terms): header with signature and home link,
 * document switcher card, and the article, in the interface language (the header switches it).
 */
import type { LegalDocs } from '~/content/legal'
import { siteLink } from '~/utils/seo'

const props = defineProps<{ docs: LegalDocs; current: 'privacy' | 'terms' }>()
const { t, locale } = useI18n()
const contact = useRuntimeConfig().public.contactEmail
const doc = computed(() => props.docs[locale.value === 'en' ? 'en' : 'ar'])
useHead({ title: () => `${doc.value.title} · tilwprompter` })
useSeoMeta({ description: () => doc.value.intro, ogTitle: () => doc.value.title, ogDescription: () => doc.value.intro })
const { siteUrl } = useRuntimeConfig().public
if (siteUrl) useHead({ link: [{ rel: 'canonical', href: siteLink(siteUrl, `/${props.current}`) }] })
</script>

<template>
  <div class="legal">
    <header class="legal__top">
      <NuxtLink to="/" :aria-label="t('nav.home')"><BrandSignature :width="143" /></NuxtLink>
      <div class="legal__actions">
        <LocaleSwitch />
        <NuxtLink to="/" class="legal__home">{{ t('nav.home') }}</NuxtLink>
      </div>
    </header>

    <div class="legal__body">
      <article class="legal__article">
        <h1 class="legal__title">{{ doc.title }}</h1>
        <p class="legal__updated">{{ t('legal.updated') }}&nbsp;&nbsp;{{ doc.updated }}</p>
        <p class="legal__intro">{{ doc.intro }}</p>

        <section v-for="s in doc.sections" :key="s.heading" class="legal__section">
          <h2 class="legal__heading">{{ s.heading }}</h2>
          <template v-for="(b, i) in s.blocks" :key="i">
            <p v-if="b.type === 'p'">{{ b.text }}</p>
            <ul v-else class="legal__list">
              <li v-for="item in b.items" :key="item" class="legal__item">{{ item }}</li>
            </ul>
          </template>
        </section>

        <footer class="legal__contact">
          <h2 class="legal__heading legal__contact-title">{{ t('legal.contact') }}</h2>
          <p class="ltr legal__mail">{{ contact }}</p>
        </footer>
      </article>

      <nav class="legal__switch" :aria-label="t('legal.docs')">
        <p class="legal__switch-label">{{ t('legal.docs') }}</p>
        <NuxtLink to="/privacy" class="legal__switch-link" :aria-current="current === 'privacy' ? 'page' : undefined">{{ t('legal.privacy') }}</NuxtLink>
        <NuxtLink to="/terms" class="legal__switch-link" :aria-current="current === 'terms' ? 'page' : undefined">{{ t('legal.terms') }}</NuxtLink>
      </nav>
    </div>
  </div>
</template>
