<script setup lang="ts">
/**
 * Admin · audit log (feature 006 US7, Figma D9 `313:1849`): every admin change, newest first, 50 at a time, filtered
 * by admin, action (from the service's action list, grouped by target), target and date range.
 */
import { actionKey, dayToIso } from '~/utils/admin'
import type { UiOption } from '~/utils/uiControls'
import { qk } from '~/services/query/keys'

definePageMeta({ layout: 'admin', middleware: 'admin' })
const { t, te } = useI18n()
useHead({ title: () => `${t('admin.nav.audit')} · ${t('admin.title')}` })
const services = useServices()

const { filters, applied } = useListQuery(['adminId', 'action', 'targetType', 'targetId', 'from', 'to'] as const)
const list = usePagedQuery({
  key: () => qk.admin.audit(applied.value),
  fetch: (cursor) => {
    const f = applied.value
    return services.admin.auditLog({
      adminId: f.adminId,
      action: f.action,
      targetType: f.targetType,
      targetId: f.targetId,
      after: dayToIso(f.from),
      before: dayToIso(f.to, true),
    }, cursor)
  },
})
const range = rangeModel(filters, 'from', 'to')
const today = toIsoDate(new Date())
const actions = useAuditActions()
const label = (a: string) => (te(`admin.audit.action.${actionKey(a)}`) ? t(`admin.audit.action.${actionKey(a)}`) : a)
// The service's action list, grouped by target (the group shows as the hint), "label · code" so either can be typed.
const actionOptions = computed<UiOption<string>[]>(() => [...actions.list.value]
  .sort((a, b) => a.targetType.localeCompare(b.targetType))
  .map(a => ({ value: a.action, label: `${label(a.action)} · ${a.action}`, hint: a.targetType, group: a.targetType })))
async function findAction(q: string) {
  const term = q.trim().toLocaleLowerCase()
  return actionOptions.value.filter(o => o.label.toLocaleLowerCase().includes(term) || o.hint!.toLocaleLowerCase().includes(term))
}
const action = pickModel(filters, 'action')
const targetId = textModel(filters, 'targetId')
</script>

<template>
  <div class="adm-page">
    <div class="adm-head">
      <div>
        <h1>{{ t('admin.nav.audit') }}</h1>
        <p class="adm-sub">{{ t('admin.audit.sub') }}</p>
      </div>
    </div>
    <div class="adm-filter">
      <span class="adm-field"><label for="f-action">{{ t('admin.audit.action.label') }}</label><UiAutocomplete id="f-action" v-model="action" class="adm-audit-page__action" :source="findAction" :selected-options="actionOptions" :debounce="0" size="sm" :placeholder="t('admin.audit.allActions')" /></span>
      <UiSearchField v-model="targetId" kind="id" size="sm" :placeholder="t('admin.audit.targetId')" :label="t('admin.audit.targetId')" />
      <span class="adm-field"><label for="f-range">{{ t('admin.range.label') }}</label><UiDatePicker id="f-range" v-model="range" mode="range" size="sm" :max="today" /></span>
      <span v-if="filters.adminId" class="adm-chip info">{{ t('admin.audit.oneAdmin') }} <button type="button" class="adm-link" :aria-label="t('common.close')" @click="filters.adminId = undefined">×</button></span>
    </div>
    <section class="adm-card">
      <AuditTable v-if="list.items.value.length" :entries="list.items.value" />
      <AdminListState v-bind="list.state.value" :empty-text="t('admin.audit.none')" @retry="list.reload" @more="list.more" />
    </section>
  </div>
</template>
