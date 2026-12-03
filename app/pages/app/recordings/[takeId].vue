<script setup lang="ts">
/**
 * Take review page (US7, T081–T083): 6:46 video / 6:58 audio, phone 6:47 / 6:59. The masthead around TakeReview, which
 * holds the review itself (shared with a script's Recordings tab).
 */
// One page instance for every take: switching tries from the slider swaps the player in place (useTakePage watches the
// id) instead of rebuilding the page.
definePageMeta({ layout: 'reader', key: 'take-review' })
const { t } = useI18n()
const route = useRoute()
const takes = useTakesStore()

const id = computed(() => String(route.params.takeId))
useHead({ title: () => `${takes.find(id.value)?.scriptTitle ?? t('nav.recordings')} · tilwprompter` })
</script>

<template>
  <div class="take-page">
    <header class="take-page__mast">
      <NuxtLink to="/app/scripts" class="take-page__brand" :aria-label="t('nav.scripts')"><LogoMotion motion="pen" layout="signature" :width="200" :every="8" hover="blink" /></NuxtLink>
      <p class="take-page__mast-title">{{ t('recordings.library') }}</p>
      <NuxtLink to="/app/recordings" class="take-page__round" :aria-label="t('recordings.all')"><UiGlyph name="back" :size="20" /></NuxtLink>
    </header>

    <main class="take-page__wrap">
      <TakeReview :take-id="id" />
    </main>
  </div>
</template>
