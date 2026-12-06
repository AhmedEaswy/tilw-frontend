<script setup lang="ts">
/**
 * Admin · feedback (feature 010, research R10): ratings and reviews over a period. Totals count each person's latest
 * rating in the period; the list shows every rating, newest first, filtered by score, where it came from and whether
 * it has a review (filters and period in the address). Section feedback (view).
 */
import { RATING_SCORES, type AdminRating, type RatingScore, type RatingVia } from '~/services/types'
import { dateTime, num, utc } from '~/utils/admin'
import { decimal } from '~/utils/adminInsights'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('admin.nav.feedback')} · ${t('admin.title')}` })
const errorText = useErrorText()
const { can } = useAdminPermissions()
const allowed = computed(() => can('feedback'))

const { period, inPeriod } = useAdminPeriod()
const services = useServices()

const summary = useResource({
  key: () => qk.admin.ratingSummary({ period: period.value }),
  load: () => services.admin.ratingSummary(period.value),
  enabled: () => allowed.value,
  staleTime: 0,
})
const { data, error, reload } = summary

const VIAS: RatingVia[] = ['web', 'app']
// The period keys are listed too, so changing a filter keeps the period in the address.
const { filters, applied } = useListQuery(['score', 'via', 'withReview', 'days', 'from', 'to'] as const, {
  allowed: { score: RATING_SCORES.map(String), via: VIAS, withReview: ['1'] },
})
const list = usePagedQuery({
  key: () => qk.admin.ratings({ ...applied.value, period: period.value }),
  enabled: () => allowed.value,
  fetch: (cursor) => {
    const f = applied.value
    return services.admin.ratings({
      score: f.score ? (Number(f.score) as RatingScore) : undefined,
      via: f.via as RatingVia | undefined,
      withReview: f.withReview === '1' || undefined,
      period: period.value,
      cursor,
    })
  },
})

const score = filterModel(filters, 'score')
const via = filterModel(filters, 'via')
const scoreOptions = computed(() => withAll(t('admin.list.all'), [...RATING_SCORES].reverse().map(n => ({ value: String(n), label: t('admin.feedback.stars', { n }) }))))
const viaOptions = computed(() => withAll(t('admin.list.all'), VIAS.map(v => ({ value: v, label: t(`admin.feedback.via.${v}`) }))))
const withReview = computed({
  get: () => filters.withReview === '1',
  set: (on: boolean) => (filters.withReview = on ? '1' : undefined),
})

const byScore = computed(() => [...RATING_SCORES].reverse().map(n => ({ key: String(n), label: t('admin.feedback.stars', { n }), value: data.value?.byScore[n] ?? 0 })))
const byDay = computed(() => (data.value?.byDay ?? []).map(d => ({ label: d.date, value: d.count })))
const reviewShare = computed(() => (data.value?.ratings ? Math.round((data.value.withReview / data.value.ratings) * 100) : 0))

// Long reviews are clamped to two lines; a row opens to the full text.
const expanded = ref(new Set<string>())
function toggle(r: AdminRating) {
  const next = new Set(expanded.value)
  if (next.has(r.id)) next.delete(r.id)
  else next.add(r.id)
  expanded.value = next
}
</script>

<template>
  <div class="adm-page" data-testid="feedback">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.feedback') }}</h1>
        <p class="adm-sub">{{ t('admin.feedback.sub') }}</p>
      </div>
      <div v-if="allowed" class="adm-actions">
        <AdminPeriodPicker />
      </div>
    </div>

    <p v-if="!allowed" class="adm-note" data-testid="feedback-forbidden">{{ t('admin.feedback.noAccess') }}</p>

    <template v-else>
      <div v-if="error" class="adm-note error" role="alert">
        {{ errorText(error) }}
        <button type="button" class="adm-link" @click="reload">{{ t('common.retry') }}</button>
      </div>
      <UiSkeleton v-else-if="!data" h="260px" />

      <section v-if="data" class="adm-panel" :aria-label="t('admin.feedback.summary')" data-testid="feedback-summary">
        <div class="adm-stats adm-strip">
          <AdminStat class="is-sel" :label="t('admin.feedback.average')" :value="data.average === null ? '—' : decimal(data.average)" :note="t('admin.feedback.latestNote')" />
          <AdminStat :label="t('admin.feedback.people')" :value="num(data.people)" :note="inPeriod" />
          <AdminStat :label="t('admin.feedback.ratings')" :value="num(data.ratings)" :note="inPeriod" />
          <AdminStat :label="t('admin.feedback.withReview')" :value="num(data.withReview)" :note="t('admin.feedback.share', { n: reviewShare })" />
        </div>
        <div class="adm-chartbox">
          <h3 class="adm-analytics__h3">{{ t('admin.feedback.byScore') }}</h3>
          <AdminSplitBar :parts="byScore" :caption="t('admin.feedback.byScore')" />
        </div>
        <div class="adm-chartbox">
          <div class="adm-charthead"><h3>{{ t('admin.feedback.byDay') }}</h3><span class="adm-muted">{{ t('admin.dash.utcDays') }}</span></div>
          <AdminBarChart :data="byDay" :caption="t('admin.feedback.byDay')" :height="110" />
        </div>
      </section>

      <div class="adm-filter">
        <span class="adm-field"><label for="f-score">{{ t('admin.feedback.score') }}</label><UiSelect id="f-score" v-model="score" :options="scoreOptions" size="sm" data-testid="filter-score" /></span>
        <span class="adm-field"><label for="f-via">{{ t('admin.feedback.from') }}</label><UiSelect id="f-via" v-model="via" :options="viaOptions" size="sm" /></span>
        <label class="adm-feedback__check"><input v-model="withReview" type="checkbox" data-testid="filter-review"> {{ t('admin.feedback.onlyReviews') }}</label>
      </div>

      <section class="adm-card">
        <div v-if="list.items.value.length" class="adm-scroll">
          <table class="adm-tbl" data-testid="feedback-table">
            <caption>{{ t('admin.feedback.list') }}</caption>
            <thead><tr>
              <th scope="col">{{ t('admin.audit.when') }}</th>
              <th scope="col">{{ t('admin.users.person') }}</th>
              <th scope="col">{{ t('admin.feedback.score') }}</th>
              <th scope="col">{{ t('admin.feedback.review') }}</th>
              <th scope="col">{{ t('admin.feedback.from') }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="r in list.items.value" :key="r.id" :data-testid="`rating-row-${r.id}`" :data-score="r.score">
                <td class="nowrap" :title="utc(r.createdAt)">{{ dateTime(r.createdAt, locale) }}</td>
                <td>
                  <NuxtLink v-if="r.user.email" :to="`/admin/users/${encodeURIComponent(r.user.id)}?tab=feedback`" class="adm-person"><b>{{ r.user.name }}</b><small class="adm-ltr">{{ r.user.email }}</small></NuxtLink>
                  <span v-else class="adm-muted">{{ t('admin.deletedPerson') }}</span>
                </td>
                <td><AdminRatingStars :score="r.score" /></td>
                <td class="adm-feedback__review-cell">
                  <template v-if="r.review">
                    <p class="adm-feedback__review" :class="{ 'is-open': expanded.has(r.id) }" :dir="'auto'">{{ r.review }}</p>
                    <button v-if="r.review.length > 120" type="button" class="adm-link" :aria-expanded="expanded.has(r.id)" @click="toggle(r)">
                      {{ expanded.has(r.id) ? t('admin.feedback.less') : t('admin.feedback.more') }}
                    </button>
                  </template>
                  <span v-else class="adm-muted">—</span>
                </td>
                <td class="nowrap">{{ t(`admin.feedback.source.${r.source}`) }} · {{ t(`admin.feedback.via.${r.via}`) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <AdminListState v-bind="list.state.value" :empty-text="t('admin.feedback.empty')" @retry="list.reload" @more="list.more" />
      </section>
    </template>
  </div>
</template>
