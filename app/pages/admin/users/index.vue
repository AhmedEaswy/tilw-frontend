<script setup lang="ts">
/**
 * Admin · users (feature 006 US2, Figma D2 `309:659`): search by email or name, filter by plan and status, newest
 * first, 50 at a time with Load more. Filters live in the address.
 */
import type { AdminStatus } from '~/services/types'
import { dateOnly, dateTime, utc } from '~/utils/admin'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t, locale } = useI18n()
useHead({ title: () => `${t('admin.nav.users')} · ${t('admin.title')}` })
const STATUSES = ['active', 'suspended', 'deletion_scheduled', 'admin'] as const

const services = useServices()
const { filters, applied } = useListQuery(['q', 'plan', 'status'] as const, { allowed: { status: STATUSES } })
const list = usePagedQuery({
  key: () => qk.admin.users(applied.value),
  fetch: (cursor) => {
    const { q, plan, status } = applied.value
    return services.admin.users({ q, plan, status: status as (typeof STATUSES)[number] | undefined }, cursor)
  },
})
const q = textModel(filters, 'q')
const plan = pickModel(filters, 'plan')
const status = filterModel(filters, 'status')
const statusOptions = computed(() => withAll(t('admin.list.all'), STATUSES.map(s => ({ value: s, label: t(`admin.status.${s}`) }))))

const plans = useAdminPlans()
const tone = (s: AdminStatus) => (s === 'active' ? 'success' : s === 'suspended' ? 'error' : 'warning')
const planName = (key: string | null) => {
  const p = plans.list.value.find(x => x.key === key)
  return p ? (locale.value === 'ar' ? p.nameAr : p.nameEn) : (key ?? '—')
}
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.users') }}</h1>
        <p class="adm-sub">{{ t('admin.users.sub') }}</p>
      </div>
    </div>

    <div class="adm-filter">
      <UiSearchField v-model="q" size="sm" :placeholder="t('admin.users.search')" :label="t('admin.users.search')" />
      <span class="adm-field"><label for="f-plan">{{ t('admin.users.plan') }}</label><AdminPlanSelect id="f-plan" v-model="plan" :plans="plans.list.value" :all-label="t('admin.list.all')" /></span>
      <span class="adm-field"><label for="f-status">{{ t('admin.users.status') }}</label><UiSelect id="f-status" v-model="status" :options="statusOptions" size="sm" /></span>
      <span class="adm-grow adm-muted">{{ t('admin.users.newest') }}</span>
    </div>
    <section class="adm-card">
      <div class="adm-scroll">
        <table class="adm-tbl">
          <caption>{{ t('admin.nav.users') }}</caption>
          <thead>
            <tr>
              <th scope="col">{{ t('admin.users.person') }}</th>
              <th scope="col">{{ t('admin.users.plan') }}</th>
              <th scope="col">{{ t('admin.users.status') }}</th>
              <th scope="col">{{ t('admin.users.signIn') }}</th>
              <th scope="col">{{ t('admin.users.admin') }}</th>
              <th scope="col">{{ t('admin.users.joined') }}</th>
              <th scope="col">{{ t('admin.users.lastActive') }}</th>
              <th scope="col">{{ t('admin.users.pending') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="u in list.items.value" :key="u.id">
              <td>
                <NuxtLink :to="`/admin/users/${encodeURIComponent(u.id)}`" class="adm-person">
                  <b>{{ u.name }}</b><small class="adm-ltr">{{ u.email }}</small>
                </NuxtLink>
              </td>
              <td><span class="adm-chip" :class="u.plan === 'free' ? '' : 'info'">{{ planName(u.plan) }}</span></td>
              <td><span class="adm-chip" :class="tone(u.status)">{{ t(`admin.status.${u.status}`) }}</span></td>
              <td data-testid="sign-in">
                <!-- Stacked: side by side they push the last column off a laptop screen. -->
                <span class="users__methods">
                  <span v-if="u.signInMethods.password" class="adm-chip">{{ t('admin.users.password') }}</span>
                  <span v-if="u.signInMethods.google" class="adm-chip info" :title="u.signInMethods.google.email">Google</span>
                </span>
              </td>
              <td>{{ u.isAdmin ? t('admin.users.yes') : '—' }}</td>
              <td class="nowrap" :title="utc(u.createdAt)">{{ dateOnly(u.createdAt, locale) }}</td>
              <td class="nowrap" :title="utc(u.lastActiveAt)">{{ u.lastActiveAt ? dateTime(u.lastActiveAt, locale) : '—' }}</td>
              <td><span v-if="u.pendingRequest" class="adm-chip warning adm-ltr">{{ u.pendingRequest.reference }}</span><span v-else>—</span></td>
            </tr>
          </tbody>
        </table>
      </div>
      <AdminListState v-bind="list.state.value" :empty-text="t('admin.users.none')" @retry="list.reload" @more="list.more" />
    </section>
  </div>
</template>

<style scoped>
.users__methods { display: inline-flex; flex-direction: column; align-items: flex-start; gap: 4px; white-space: nowrap; }
</style>
