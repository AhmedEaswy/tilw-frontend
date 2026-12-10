<script setup lang="ts">
/**
 * Admin · AI usage (feature 006 US5, Figma D8 `312:1564`): totals for a period and groups by provider, capability,
 * day (with a chart, every UTC day, zeros included) or person (top 100 by credits, linking to the person). Feature 012:
 * grouping by format style, the refused custom styles and failed checks, and format tries applied per style.
 */
import type { UsageGroupBy } from '~/services/types'
import { dayToIso, num, usd } from '~/utils/admin'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t } = useI18n()
useHead({ title: () => `${t('admin.nav.usage')} · ${t('admin.title')}` })
const GROUPS: UsageGroupBy[] = ['provider', 'capability', 'day', 'user', 'style']

const services = useServices()
const { filters, applied } = useListQuery(['groupBy', 'from', 'to'] as const, { allowed: { groupBy: GROUPS } })
const range = rangeModel(filters, 'from', 'to')
const today = toIsoDate(new Date())
const groupBy = computed<UsageGroupBy>(() => (filters.groupBy as UsageGroupBy) ?? 'provider')
const usage = useResource({
  key: () => qk.admin.aiUsage(applied.value),
  load: () => {
    const { from, to, groupBy } = applied.value
    return services.admin.aiUsage({ from: dayToIso(from), to: dayToIso(to, true) }, (groupBy as UsageGroupBy | undefined) ?? 'provider')
  },
  staleTime: 0,
})
const { data, error, loading, reload: load } = usage
/** Feature 013: what the credits used sell for on Pro monthly, less what the providers cost. */
const margin = computed(() => {
  const d = data.value
  return d?.creditSaleUsd ? Math.round((d.totals.credits * d.creditSaleUsd - (d.totals.costUsd ?? 0)) * 100) / 100 : null
})
const chart = computed(() => (groupBy.value === 'day' ? (data.value?.groups ?? []).map(g => ({ label: g.key, value: g.credits })) : []))
const keyLabel = (k: string) => (groupBy.value === 'capability' ? t(`admin.capability.${k}`) : groupBy.value === 'style' ? (k ? t(`admin.ai.styles.${k}`) : '—') : k)
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.usage') }}</h1>
        <p class="adm-sub">{{ t('admin.ai.usageSub') }}</p>
      </div>
      <div class="adm-actions">
        <span class="adm-field"><label for="f-range">{{ t('admin.range.label') }}</label><UiDatePicker id="f-range" v-model="range" mode="range" size="sm" :max="today" /></span>
      </div>
    </div>
    <AdminListState :loading="loading" :loaded="!!data" :error="error" :empty="false" @retry="load" />

    <template v-if="data">
      <div class="adm-stats">
        <AdminStat :label="t('admin.ai.calls')" :value="num(data.totals.calls)" :note="t('admin.ai.callsNote', { ok: num(data.totals.succeeded), failed: num(data.totals.failed), pending: num(data.totals.pending) })" />
        <AdminStat :label="t('admin.ai.credits')" :value="num(data.totals.credits)" :note="t('admin.ai.creditsNote')" />
        <AdminStat :label="t('admin.ai.cost')" :value="usd(data.totals.costUsd ?? 0)" :note="t('admin.ai.tokensLine', { input: num(data.totals.inputTokens ?? 0), output: num(data.totals.outputTokens ?? 0) })" />
        <AdminStat v-if="margin !== null" :label="t('admin.ai.margin')" :value="usd(margin)" :note="t('admin.ai.marginNote', { price: usd(data.creditSaleUsd ?? 0) })" />
        <AdminStat :label="t('admin.ai.words')" :value="num(data.totals.words)" :note="t('admin.capability.format')" />
        <AdminStat :label="t('admin.ai.seconds')" :value="num(data.totals.seconds)" :note="t('admin.ai.secondsNote')" />
        <AdminStat :label="t('admin.ai.ruleInvalid')" :value="num(data.totals.ruleInvalid ?? 0)" :note="t('admin.ai.ruleInvalidNote')" />
        <AdminStat :label="t('admin.ai.failedChecks')" :value="num(data.totals.failedChecks ?? 0)" :note="t('admin.ai.failedChecksNote')" />
      </div>

      <section class="adm-card">
        <div class="adm-toolbar">
          <div class="adm-seg" role="group" :aria-label="t('admin.ai.groupBy')">
            <button v-for="g in GROUPS" :key="g" type="button" :aria-pressed="groupBy === g" @click="filters.groupBy = g === 'provider' ? undefined : g">{{ t(`admin.ai.by.${g}`) }}</button>
          </div>
          <span class="adm-grow adm-muted">{{ t('admin.dash.utcDays') }}</span>
        </div>
        <div v-if="groupBy === 'day'" class="adm-card-pad">
          <AdminBarChart :data="chart" :caption="t('admin.ai.creditsByDay')" :height="120" />
        </div>
        <div class="adm-scroll">
          <table class="adm-tbl">
            <caption>{{ t(`admin.ai.by.${groupBy}`) }}</caption>
            <thead><tr>
              <th scope="col">{{ t(`admin.ai.col.${groupBy}`) }}</th>
              <th scope="col" class="n">{{ t('admin.ai.calls') }}</th><th scope="col" class="n">{{ t('admin.ai.ok') }}</th><th scope="col" class="n">{{ t('admin.ai.failed') }}</th>
              <th scope="col" class="n">{{ t('admin.ai.credits') }}</th><th scope="col" class="n">{{ t('admin.ai.cost') }}</th><th scope="col" class="n">{{ t('admin.ai.words') }}</th><th scope="col" class="n">{{ t('admin.ai.seconds') }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="g in data.groups" :key="g.key">
                <td>
                  <NuxtLink v-if="groupBy === 'user' && g.user?.email" :to="`/admin/users/${encodeURIComponent(g.key)}`" class="adm-person"><b>{{ g.user.name }}</b><small class="adm-ltr">{{ g.user.email }}</small></NuxtLink>
                  <span v-else-if="groupBy === 'user'" class="adm-muted">{{ t('admin.deletedPerson') }}</span>
                  <b v-else class="adm-ltr">{{ keyLabel(g.key) }}</b>
                </td>
                <td class="n">{{ num(g.calls) }}</td><td class="n">{{ num(g.succeeded) }}</td><td class="n">{{ num(g.failed) }}</td>
                <td class="n"><b>{{ num(g.credits) }}</b></td><td class="n adm-ltr">{{ usd(g.costUsd ?? 0) }}</td><td class="n">{{ num(g.words) }}</td><td class="n">{{ num(g.seconds) }}</td>
              </tr>
            </tbody>
          </table>
        </div>
        <UiEmptyLine v-if="!data.groups.length" class="adm-empty" centered bare motion="sleep" :text="t('admin.ai.noCalls')" />
      </section>

      <!-- Feature 012: format tries per style and how many were applied -->
      <section v-if="data.formatTries?.length" class="adm-card">
        <div class="adm-scroll">
          <table class="adm-tbl">
            <caption>{{ t('admin.ai.tries.title') }}</caption>
            <thead><tr>
              <th scope="col">{{ t('admin.ai.style') }}</th><th scope="col" class="n">{{ t('admin.ai.tries.count') }}</th>
              <th scope="col" class="n">{{ t('admin.ai.tries.applied') }}</th><th scope="col" class="n">{{ t('admin.ai.tries.rate') }}</th>
            </tr></thead>
            <tbody>
              <tr v-for="r in data.formatTries" :key="r.style">
                <td>{{ t(`admin.ai.styles.${r.style}`) }}</td><td class="n">{{ num(r.tries) }}</td><td class="n">{{ num(r.applied) }}</td>
                <td class="n">{{ num(Math.round(r.appliedRate * 100)) }}%</td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>
