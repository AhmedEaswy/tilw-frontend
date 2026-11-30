<script setup lang="ts">
/**
 * Admin · payments (feature 006 US4, Figma D7 `311:2092`): fulfilled upgrade requests for a date range, newest first,
 * with the count and total for the whole range (not just the rows loaded).
 */
import { dateOnly, dayToIso, money, num, utc } from '~/utils/admin'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('admin.nav.payments')} · ${t('admin.title')}` })

const services = useServices()
const { filters, applied } = useListQuery(['from', 'to', 'userId'] as const)
const list = usePagedQuery({
  key: () => qk.admin.payments(applied.value),
  fetch: (cursor) => {
    const { from, to, userId } = applied.value
    return services.admin.payments({ from: dayToIso(from), to: dayToIso(to, true), userId }, cursor)
  },
})
// Totals come with the first page of the current filters, so they never belong to an older filter.
const totals = computed(() => list.first.value)
const range = rangeModel(filters, 'from', 'to')
const today = toIsoDate(new Date())
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.payments') }}</h1>
        <p class="adm-sub">{{ t('admin.pay.sub') }}</p>
      </div>
      <div class="adm-actions">
        <span class="adm-field"><label for="f-range">{{ t('admin.range.label') }}</label><UiDatePicker id="f-range" v-model="range" mode="range" size="sm" :max="today" /></span>
      </div>
    </div>
    <div v-if="totals" class="adm-stats" aria-live="polite">
      <AdminStat :label="t('admin.pay.count')" :value="num(totals.count)" :note="t('admin.pay.wholeRange')" />
      <AdminStat :label="t('admin.pay.total')" :value="money(totals.totalCents)" :note="t('admin.pay.usd')" />
      <AdminStat :label="t('admin.pay.average')" :value="totals.count ? money(Math.round(totals.totalCents / totals.count)) : '—'" :note="t('admin.pay.perPayment')" />
    </div>
    <section class="adm-card">
      <div v-if="list.items.value.length" class="adm-scroll">
        <table class="adm-tbl">
          <caption>{{ t('admin.nav.payments') }}</caption>
          <thead><tr>
            <th scope="col">{{ t('admin.pay.date') }}</th><th scope="col">{{ t('admin.reqs.reference') }}</th><th scope="col">{{ t('admin.users.person') }}</th>
            <th scope="col">{{ t('admin.users.plan') }}</th><th scope="col" class="n">{{ t('admin.pay.amount') }}</th><th scope="col">{{ t('admin.pay.recordedBy') }}</th><th scope="col">{{ t('admin.plan.note') }}</th>
          </tr></thead>
          <tbody>
            <tr v-for="p in list.items.value" :key="p.id">
              <td class="nowrap" :title="utc(p.paidAt)">{{ dateOnly(p.paidAt, locale) }}</td>
              <td><b class="adm-ltr">{{ p.reference }}</b></td>
              <td>
                <NuxtLink v-if="p.user.email" :to="`/admin/users/${encodeURIComponent(p.user.id)}`" class="adm-person"><b>{{ p.user.name }}</b><small class="adm-ltr">{{ p.user.email }}</small></NuxtLink>
                <span v-else class="adm-muted">{{ t('admin.deletedPerson') }}</span>
              </td>
              <td>{{ p.plan }} · {{ t(`admin.period.${p.period}`) }}</td>
              <td class="n"><b>{{ money(p.amountCents) }}</b></td>
              <td><span class="adm-ltr">{{ p.recordedBy?.email ?? '—' }}</span></td>
              <td>{{ p.note ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <AdminListState v-bind="list.state.value" @retry="list.reload" @more="list.more" />
    </section>
  </div>
</template>
