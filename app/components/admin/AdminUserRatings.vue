<script setup lang="ts">
/** Feature 010 · user detail · Feedback: the person's ratings and reviews, newest first. Section feedback (view). */
import { dateTime, utc } from '~/utils/admin'
import { qk } from '~/services/query/keys'

const props = defineProps<{ userId: string }>()
const { t, locale } = useI18n()
const errorText = useErrorText()
const services = useServices()
const ratings = useResource({ key: () => qk.admin.userRatings(props.userId), load: () => services.admin.userRatings(props.userId), keepPrevious: false })
const { data, reload: load } = ratings
const error = computed(() => (ratings.loading.value ? null : ratings.error.value))
const latest = computed(() => data.value?.[0] ?? null)
</script>

<template>
  <div class="adm-uratings" data-testid="tab-feedback">
    <div v-if="error" class="adm-note error" role="alert">
      {{ errorText(error) }} <button type="button" class="adm-link" @click="load">{{ t('common.retry') }}</button>
    </div>
    <UiSkeleton v-else-if="!data" h="160px" />
    <UiEmptyLine v-else-if="!data.length" class="adm-empty" data-testid="ratings-empty" centered bare motion="sleep" :text="t('admin.feedback.notYet')" />
    <template v-else>
      <section class="adm-group">
        <div class="adm-ghead"><h2>{{ t('admin.feedback.latest') }}</h2></div>
        <div class="adm-panel adm-uratings__latest">
          <AdminRatingStars :score="latest!.score" />
          <span>{{ t(`admin.feedback.word.${latest!.score}`) }}</span>
          <span class="adm-muted">{{ dateTime(latest!.createdAt, locale) }}</span>
        </div>
      </section>
      <section class="adm-group">
        <div class="adm-ghead"><h2>{{ t('admin.feedback.history') }}</h2><span class="adm-gsub adm-end">{{ t('admin.feedback.count', { n: data.length }) }}</span></div>
        <div class="adm-card">
          <ol class="adm-uratings__list">
            <li v-for="r in data" :key="r.id" class="adm-uratings__item" data-testid="user-rating">
              <div class="adm-uratings__meta">
                <AdminRatingStars :score="r.score" />
                <span class="adm-muted" :title="utc(r.createdAt)">{{ dateTime(r.createdAt, locale) }}</span>
                <span class="adm-muted">{{ t(`admin.feedback.source.${r.source}`) }} · {{ t(`admin.feedback.via.${r.via}`) }}</span>
              </div>
              <p v-if="r.review" class="adm-uratings__review" dir="auto">{{ r.review }}</p>
            </li>
          </ol>
        </div>
      </section>
    </template>
  </div>
</template>
