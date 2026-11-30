<script setup lang="ts">
/**
 * "Continue current script" card (6:18 desktop, 6:20 phone): photograph, "آخر نص فتحته", title,
 * a script monitor with the current paragraph and its position, then تدرب / إعداد التسجيل.
 */
import type { ScriptSummary } from '~/services/types'

const props = defineProps<{ script: ScriptSummary }>()
const { t, locale } = useI18n()

const total = computed(() => Math.max(1, props.script.paragraphCount))
const current = computed(() => Math.min(total.value, (props.script.lastPosition?.paragraph ?? 0) + 1))
// Figma writes the position with Arabic-Indic digits ("الفقرة ١ من ٣").
const fmt = (n: number) => new Intl.NumberFormat(localeTag(locale.value, { digits: 'arab' })).format(n)
</script>

<template>
  <section class="ui-card ui-card--stage lo-card" :aria-labelledby="`lo-${script.id}`">
    <img class="lo-card__photo" src="/media/glass.jpg" alt="" loading="lazy">
    <div class="lo-card__head">
      <p class="ui-kicker ui-kicker--stage lo-card__kicker"><span class="lo-card__cue" aria-hidden="true" />{{ t('library.lastOpened') }}</p>
      <h2 class="lo-card__title" :id="`lo-${script.id}`" dir="auto">{{ script.title }}</h2>
    </div>
    <div class="lo-card__monitor">
      <p class="lo-card__line" dir="auto">{{ script.excerpt }}</p>
      <div class="lo-card__pos">
        <span>{{ t('library.paragraphOf', { n: fmt(current), total: fmt(total) }) }}</span>
        <span class="lo-card__bars" aria-hidden="true">
          <i v-for="i in Math.min(total, 6)" :key="i" class="lo-card__bar" :class="{ 'is-on': i === Math.min(current, 6) }" />
        </span>
      </div>
      <UiButton class="lo-card__rehearse-phone" tone="cue" :to="`/app/scripts/${script.id}/rehearse`">{{ t('library.rehearse') }}</UiButton>
    </div>
    <div class="ui-actions ui-actions--stack lo-card__actions">
      <UiButton tone="cue" :to="`/app/scripts/${script.id}/rehearse`">{{ t('library.rehearse') }}</UiButton>
      <UiButton tone="dark" :to="`/app/scripts/${script.id}/record`">{{ t('library.setupRecording') }}</UiButton>
    </div>
  </section>
</template>
