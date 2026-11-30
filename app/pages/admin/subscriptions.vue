<script setup lang="ts">
/**
 * Admin · subscriptions and upgrade requests (feature 006 US4, Figma D7 `311:1459`, `311:1800`): two tabs (in the
 * address). Subscriptions: filters by state, plan, source and person, move the end, end early with a reason.
 * Requests: pending first, search by reference or email, open a WhatsApp chat with the number the person left,
 * Mark paid (start, end, note) or Reject.
 */

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t } = useI18n()
useHead({ title: () => `${t('admin.nav.subscriptions')} · ${t('admin.title')}` })

// One set of address filters for both tabs; each tab's list (its own component) reads the keys it knows.
const { filters, applied } = useListQuery(['tab', 'state', 'plan', 'source', 'userId', 'q'] as const, {
  allowed: { tab: ['subscriptions', 'requests'] },
})
const tab = computed(() => (filters.tab === 'requests' ? 'requests' : 'subscriptions'))
const setTab = (v: 'subscriptions' | 'requests') => {
  filters.state = undefined
  filters.tab = v === 'requests' ? 'requests' : undefined
}
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.subscriptions') }}</h1>
        <p class="adm-sub">{{ tab === 'requests' ? t('admin.reqs.sub') : t('admin.subs.sub') }}</p>
      </div>
    </div>
    <div class="adm-seg" role="group" :aria-label="t('admin.nav.subscriptions')">
      <button type="button" :aria-pressed="tab === 'subscriptions'" @click="setTab('subscriptions')">{{ t('admin.subs.tab') }}</button>
      <button type="button" :aria-pressed="tab === 'requests'" @click="setTab('requests')">{{ t('admin.reqs.tab') }}</button>
    </div>

    <AdminSubscriptionsList v-if="tab === 'subscriptions'" :filters="filters" :applied="applied" @clear-person="filters.userId = undefined" />
    <AdminUpgradeRequests v-else :filters="filters" :applied="applied" />
  </div>
</template>
